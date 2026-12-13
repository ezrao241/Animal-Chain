// Server entry: builds the savanna, fills it with wildlife, runs the round clock and handles every player request.
import { Lighting, Players, ReplicatedStorage, RunService, StarterPlayer, Workspace } from "@rbxts/services";
import { INTERMISSION_SECONDS, ROUND_SECONDS, type PassId } from "shared/config";
import { canPlay, COAT_LEVELS, levelOf } from "shared/economy";
import { P, R, type ClientAction, type ProfileView } from "shared/net";
import { ANIMALS, SPECIES, type Species } from "shared/species";
import { PASSES } from "shared/passes";
import { buildWorld } from "./world";
import { load, forget, profiles, startAutosave } from "./data";
import { checkPasses, has, listenForPurchases, onPassesChanged, owned, promptPass } from "./passes";
import { ability, actRemote, alive, beasts, interact, markDirty, now, onDeath, onSecondWind, playerBeast, push, reward, spawn, takeDirty, upkeep } from "./beasts";
import { populate, think, topUp } from "./wildlife";

Players.CharacterAutoLoads = false;
StarterPlayer.DevComputerCameraMovementMode = Enum.DevComputerCameraMovementMode.Follow;
StarterPlayer.DevTouchCameraMovementMode = Enum.DevTouchCameraMovementMode.Follow;
StarterPlayer.CameraMaxZoomDistance = 90;
StarterPlayer.EnableMouseLockOption = false;
StarterPlayer.CameraMinZoomDistance = 6;

buildWorld();
populate();
ReplicatedStorage.SetAttribute("Ready", true);
startAutosave();
listenForPurchases();

function view(pl: Player): ProfileView {
	const p = profiles.get(pl)!;
	return {
		pawprints: p.pawprints,
		xp: p.xp,
		unlocked: p.unlocked,
		coat: p.coat,
		passes: owned.get(pl) ?? {},
		best: { longestLife: p.longestLife, hunts: p.hunts, escapes: p.escapes, rounds: p.rounds },
	};
}
const sendProfile = (pl: Player) => profiles.get(pl) && push(pl, { kind: "profile", profile: view(pl) });
onPassesChanged((pl) => {
	sendProfile(pl);
	push(pl, { kind: "toast", text: "Thanks! Your pass is active now.", good: true });
});

Players.PlayerAdded.Connect((pl) => {
	const ls = new Instance("Folder");
	ls.Name = "leaderstats";
	const paw = new Instance("IntValue");
	paw.Name = "Pawprints";
	paw.Parent = ls;
	const round = new Instance("IntValue");
	round.Name = "Round";
	round.Parent = ls;
	ls.Parent = pl;
	pl.SetAttribute(P.round, 0);
	const prof = load(pl);
	paw.Value = prof.pawprints;
	checkPasses(pl);
	sendProfile(pl);
});
Players.PlayerRemoving.Connect((pl) => {
	const b = playerBeast(pl);
	if (b) {
		beasts.delete(b.model);
		b.model.Destroy();
	}
	forget(pl);
});

// ---------------------------------------------------------------- requests from players (never trusted as sent)
const lastPress = new Map<Player, number>();
const isSpecies = (s: unknown): s is Species => typeIs(s, "string") && SPECIES.includes(s as Species);
actRemote.OnServerEvent.Connect((pl, raw) => {
	if (!typeIs(raw, "table")) return;
	const msg = raw as ClientAction;
	const prof = profiles.get(pl);
	if (!prof) return;
	const b = playerBeast(pl);
	const passes = owned.get(pl) ?? {};
	switch (msg.kind) {
		case "spawn": {
			if (b && alive(b)) return;
			if (ReplicatedStorage.GetAttribute("Ready") !== true) {
				push(pl, { kind: "toast", text: "The savanna is still being built. Try again in a moment." });
				return;
			}
			if (!isSpecies(msg.species) || !canPlay(msg.species, prof.unlocked, passes)) return;
			const coat = typeIs(msg.coat, "number") ? math.floor(msg.coat) : 0;
			const lv = levelOf(prof.xp[msg.species] ?? 0);
			const ok = coat >= 0 && coat < COAT_LEVELS.size() && lv >= COAT_LEVELS[coat];
			prof.coat[msg.species] = ok ? coat : 0;
			spawn(msg.species, ok ? coat : 0, pl);
			return;
		}
		case "interact":
		case "ability": {
			const t = now();
			if (t - (lastPress.get(pl) ?? 0) < 0.2) return;
			lastPress.set(pl, t);
			if (!b) return;
			if (msg.kind === "interact") interact(b);
			else ability(b);
			return;
		}
		case "sprint":
			if (b) b.gear = msg.on === true ? "sprint" : "run";
			return;
		case "crouch":
			if (b) {
				b.crouch = msg.on === true;
				b.model.SetAttribute("Pose", b.crouch ? "crouch" : "");
			}
			return;
		case "unlock": {
			if (!isSpecies(msg.species) || canPlay(msg.species, prof.unlocked, passes)) return;
			const price = ANIMALS[msg.species].price;
			if (prof.pawprints < price) {
				push(pl, { kind: "toast", text: `You need ${price - prof.pawprints} more Pawprints for the ${ANIMALS[msg.species].name}.` });
				return;
			}
			prof.pawprints -= price;
			prof.unlocked.push(msg.species);
			const pv = pl.FindFirstChild("leaderstats")?.FindFirstChild("Pawprints") as IntValue | undefined;
			if (pv) pv.Value = prof.pawprints;
			push(pl, { kind: "toast", text: `${ANIMALS[msg.species].name} unlocked for good!`, good: true });
			markDirty(pl);
			return;
		}
		case "buyPass": {
			const valid = PASSES.some((p) => p.id === msg.pass);
			if (!valid) return;
			if (has(pl, msg.pass as PassId)) return;
			if (!promptPass(pl, msg.pass as PassId))
				push(pl, { kind: "toast", text: "This pass isn't on sale yet (the game owner hasn't added its ID)." });
			return;
		}
	}
});

// ---------------------------------------------------------------- deaths and Second Wind
const usedSecondWind = new Set<Player>();
onSecondWind((b) => {
	const pl = b.player;
	if (!pl || !has(pl, "secondWind") || usedSecondWind.has(pl)) return false;
	usedSecondWind.add(pl);
	return true;
});
onDeath((b, cause) => {
	const pl = b.player!;
	const facts = ANIMALS[b.species].facts;
	const f = facts[math.random(0, facts.size() - 1)];
	push(pl, { kind: "death", cause, species: b.species, seconds: math.floor(now() - b.bornAt), earned: b.lifeEarned, fact: f.text, source: f.source });
	sendProfile(pl);
});

// ---------------------------------------------------------------- the simulation tick (10 Hz) and wildlife brains
let acc = 0,
	topUpAt = 0;
RunService.Heartbeat.Connect((dt) => {
	acc += dt;
	if (acc < 0.1) return;
	const step = acc;
	acc = 0;
	const t = now();
	for (const [, b] of beasts) {
		if (!alive(b)) continue;
		upkeep(b, step);
		if (!b.player && t >= b.thinkAt) {
			b.thinkAt = t + 0.3;
			think(b);
		}
	}
	if (t > topUpAt) {
		topUpAt = t + 2;
		topUp();
	}
	for (const pl of takeDirty()) sendProfile(pl);
	// a 15-minute savanna day
	Lighting.ClockTime = (Lighting.ClockTime + (step * 24) / 900) % 24;
});

// ---------------------------------------------------------------- rounds
task.spawn(() => {
	let n = 0;
	for (;;) {
		n++;
		ReplicatedStorage.SetAttribute(R.number, n);
		ReplicatedStorage.SetAttribute(R.phase, "round");
		ReplicatedStorage.SetAttribute(R.endsAt, Workspace.GetServerTimeNow() + ROUND_SECONDS);
		usedSecondWind.clear();
		task.wait(ROUND_SECONDS);
		// alive at the bell: survivor bonus (x streak)
		for (const pl of Players.GetPlayers()) {
			const b = playerBeast(pl);
			if (b && alive(b)) reward(b, "survivor");
		}
		const ranking = Players.GetPlayers()
			.map((pl) => ({ name: pl.DisplayName, points: (pl.GetAttribute(P.round) as number | undefined) ?? 0, species: ((pl.GetAttribute(P.species) as Species | undefined) ?? "zebra") as Species, pl }))
			.filter((r) => r.points > 0);
		ranking.sort((a, b) => a.points > b.points);
		const top = ranking.map((r) => ({ name: r.name, points: r.points, species: r.species }));
		for (const pl of Players.GetPlayers()) {
			const prof = profiles.get(pl);
			if (prof && ((pl.GetAttribute(P.round) as number | undefined) ?? 0) > 0) {
				prof.rounds++;
				markDirty(pl);
			}
			const you = ranking.findIndex((r) => r.pl === pl) + 1;
			push(pl, { kind: "roundOver", ranking: top.filter((_, i) => i < 8), you });
		}
		ReplicatedStorage.SetAttribute(R.phase, "break");
		ReplicatedStorage.SetAttribute(R.endsAt, Workspace.GetServerTimeNow() + INTERMISSION_SECONDS);
		task.wait(INTERMISSION_SECONDS);
		for (const pl of Players.GetPlayers()) {
			pl.SetAttribute(P.round, 0);
			const rv = pl.FindFirstChild("leaderstats")?.FindFirstChild("Round") as IntValue | undefined;
			if (rv) rv.Value = 0;
		}
	}
});
