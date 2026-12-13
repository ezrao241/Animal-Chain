// Every animal on the map, player or wildlife, is a Beast and follows the same rules: hunger and thirst, stamina and
// gears, eating, drinking, catching, abilities, death and carcasses. Players earn Pawprints through reward().
import { Players, ReplicatedStorage, Workspace } from "@rbxts/services";
import { payout, stats, levelOf, MAX_LEVEL, COAT_LEVELS, type RewardKind } from "shared/economy";
import { A, P, PUSH, REMOTES_FOLDER, type ServerPush } from "shared/net";
import { ANIMALS, CLAN_RANGE, CLAN_SIZE, STUDS, canEat, type Species } from "shared/species";
import { COATS } from "shared/passes";
import { buildAnimal, coatCount } from "./animals";
import { has, owned } from "./passes";
import { profiles } from "./data";
import { near, world, setPatchVisible, PATCH_REGROW, groundAt, WATER_LEVEL } from "./world";

export type Gear = "still" | "walk" | "run" | "sprint" | "stalk";
export type Mood = "wander" | "graze" | "drink" | "flee" | "stalk" | "chase" | "rest" | "scavenge";

export interface Beast {
	id: number;
	species: Species;
	model: Model;
	root: BasePart;
	hum: Humanoid;
	player?: Player;
	coat: number;
	hunger: number;
	thirst: number;
	stamina: number;
	exhausted: boolean;
	gear: Gear;
	crouch: boolean;
	bornAt: number;
	protectedUntil: number;
	abilityReady: number;
	abilityUntil: number;
	stunUntil: number;
	busyUntil: number;
	hideUntil: number;
	airUntil: number;
	threatAt: number;
	paidMinutes: number;
	lifeEarned: number;
	dead: boolean;
	// wildlife brain
	mood: Mood;
	target?: Beast;
	goal?: Vector3;
	home: Vector3;
	thinkAt: number;
	moodUntil: number;
	chaseStart: number;
}

export const beasts = new Map<Model, Beast>();
let nextId = 1;
export const now = () => os.clock();

const animals = new Instance("Folder");
animals.Name = "Animals";
animals.Parent = Workspace;
const carcasses = new Instance("Folder");
carcasses.Name = "Carcasses";
carcasses.Parent = Workspace;

const remotes = new Instance("Folder");
remotes.Name = REMOTES_FOLDER;
remotes.Parent = ReplicatedStorage;
export const actRemote = new Instance("RemoteEvent");
actRemote.Name = "Act";
actRemote.Parent = remotes;
export const pushRemote = new Instance("RemoteEvent");
pushRemote.Name = PUSH;
pushRemote.Parent = remotes;
export const push = (pl: Player, msg: ServerPush) => pushRemote.FireClient(pl, msg);
export const toast = (b: Beast, text: string, good = false) => {
	if (b.player) push(b.player, { kind: "toast", text, good });
};

/** half the head-and-body length in studs (for reach measured body to body) */
const HALF: Record<Species, number> = { lion: 1.05, leopard: 0.72, hyena: 0.7, zebra: 1.12, impala: 0.68, warthog: 0.62 };
/** how far past its own nose a hunter's catch reaches, metres (game rule) */
const REACH: Record<Species, number> = { lion: 1.8, leopard: 1.6, hyena: 1.5, zebra: 0, impala: 0, warthog: 0 };
export const SPAWN_SHIELD = 6;
export const THIRST_RATE = 100 / 240;
export const FULL = 90;

export const flat = (v: Vector3) => new Vector3(v.X, 0, v.Z);
export const gap = (a: Beast, b: Beast) => flat(a.root.Position.sub(b.root.Position)).Magnitude / STUDS;
const facing = (b: Beast) => flat(b.root.CFrame.LookVector).Unit;
/** angle in degrees between where `a` faces and the direction to `b` */
export function bearing(a: Beast, b: Beast) {
	const to = flat(b.root.Position.sub(a.root.Position));
	if (to.Magnitude < 0.01) return 0;
	return math.deg(math.acos(math.clamp(facing(a).Dot(to.Unit), -1, 1)));
}
export const alive = (b: Beast) => !b.dead && b.model.Parent !== undefined;
export const passesOf = (b: Beast) => (b.player ? owned.get(b.player) ?? {} : {});
export const levelFor = (b: Beast) => {
	if (!b.player) return 1;
	const prof = profiles.get(b.player);
	return prof ? levelOf(prof.xp[b.species] ?? 0) : 1;
};
export const statsOf = (b: Beast) => stats(b.species, { passes: passesOf(b), level: levelFor(b) });

// ---------------------------------------------------------------- rewards
const dirty = new Set<Player>();
export const markDirty = (pl: Player) => dirty.add(pl);
export const takeDirty = () => {
	const list = [...dirty];
	dirty.clear();
	return list;
};
const LABEL: Record<RewardKind, string> = {
	graze: "Grazed",
	browse: "Browsed an acacia",
	roots: "Dug up roots",
	drink: "A long drink",
	hunt: "Successful hunt",
	scavenge: "Scavenged",
	escape: "Escaped",
	kick: "Kick landed",
	minute: "Still alive",
	survivor: "Survived the round",
};

export function reward(b: Beast, kind: RewardKind, prey?: Species) {
	const pl = b.player;
	if (!pl) return;
	const prof = profiles.get(pl);
	if (!prof) return;
	const alive = now() - b.bornAt;
	const before = levelOf(prof.xp[b.species] ?? 0);
	const { coins, xp } = payout(kind, alive, { passes: passesOf(b), level: before }, prey);
	prof.pawprints += coins;
	prof.earned += coins;
	prof.xp[b.species] = (prof.xp[b.species] ?? 0) + xp;
	b.lifeEarned += coins;
	pl.SetAttribute(P.round, ((pl.GetAttribute(P.round) as number | undefined) ?? 0) + coins);
	const ls = pl.FindFirstChild("leaderstats");
	const pv = ls?.FindFirstChild("Pawprints") as IntValue | undefined;
	if (pv) pv.Value = prof.pawprints;
	const rv = ls?.FindFirstChild("Round") as IntValue | undefined;
	if (rv) rv.Value = pl.GetAttribute(P.round) as number;
	toast(b, `${LABEL[kind]} +${coins} 🐾`, true);
	const after = levelOf(prof.xp[b.species]);
	if (after > before) {
		const coatIdx = COAT_LEVELS.indexOf(after);
		const coat = coatIdx > 0 && COATS[b.species][coatIdx] !== undefined ? ` New coat: ${COATS[b.species][coatIdx]}!` : "";
		toast(b, `${ANIMALS[b.species].name} level ${after}${after === MAX_LEVEL ? " (max)" : ""}: faster, longer sprints, quicker ability.${coat}`, true);
	}
	markDirty(pl);
}

// ---------------------------------------------------------------- spawning
function habitat(species: Species) {
	const rng = new Random();
	const pick = <T>(list: T[]) => list[rng.NextInteger(0, list.size() - 1)];
	switch (species) {
		case "zebra":
		case "impala":
			return near(pick(world.waters), 15, 150, rng);
		case "warthog":
			return near(pick(world.burrows), 4, 30, rng);
		case "leopard":
			return near(pick(world.trees), 2, 14, rng);
		case "hyena":
			return near(pick(world.kopjes), 4, 40, rng);
		case "lion":
			return near(pick(world.thickets), 4, 30, rng);
	}
}

/** a habitat spot for this species out of sight (45 m) of anything that could take it */
export function safeSpot(species: Species) {
	let best = habitat(species);
	for (let i = 0; i < 14; i++) {
		const p = habitat(species);
		let ok = true;
		for (const [, o] of beasts)
			if (alive(o) && canEat(o.species, species) && flat(o.root.Position.sub(p)).Magnitude < 45 * STUDS) {
				ok = false;
				break;
			}
		if (ok) return p;
		best = p;
	}
	return best;
}

export function spawn(species: Species, coat: number, player?: Player): Beast {
	const at = safeSpot(species);
	const built = buildAnimal(species, math.clamp(coat, 0, coatCount(species) - 1), at.add(new Vector3(0, 1.5, 0)), math.random() * math.pi * 2, player ? player.DisplayName : ANIMALS[species].name);
	const t = now();
	const b: Beast = {
		id: nextId++,
		species,
		model: built.model,
		root: built.root,
		hum: built.humanoid,
		player,
		coat,
		hunger: 100,
		thirst: 70 + math.random() * 25,
		stamina: 100,
		exhausted: false,
		gear: "run",
		crouch: false,
		bornAt: t,
		protectedUntil: t + (player ? SPAWN_SHIELD : 3),
		abilityReady: t,
		abilityUntil: 0,
		stunUntil: 0,
		busyUntil: 0,
		hideUntil: 0,
		airUntil: 0,
		threatAt: 0,
		paidMinutes: 0,
		lifeEarned: 0,
		dead: false,
		mood: "wander",
		home: at,
		thinkAt: t + math.random(),
		moodUntil: 0,
		chaseStart: 0,
	};
	built.model.SetAttribute(A.npc, player === undefined);
	if (player) built.model.SetAttribute(A.owner, player.UserId);
	built.humanoid.DisplayDistanceType = player ? Enum.HumanoidDisplayDistanceType.Viewer : Enum.HumanoidDisplayDistanceType.None;
	built.model.Parent = animals;
	beasts.set(built.model, b);
	if (player) {
		player.Character = built.model;
		pcall(() => built.root.SetNetworkOwner(player));
		player.SetAttribute(P.alive, Workspace.GetServerTimeNow());
		player.SetAttribute(P.species, species);
		player.SetAttribute(P.shield, Workspace.GetServerTimeNow() + SPAWN_SHIELD);
	} else pcall(() => built.root.SetNetworkOwner(undefined));
	built.humanoid.Died.Connect(() => {
		if (!b.dead) die(b, "died.");
	});
	return b;
}

// ---------------------------------------------------------------- death and carcasses
let onPlayerDeath: (b: Beast, cause: string) => void = () => {};
export const onDeath = (f: (b: Beast, cause: string) => void) => (onPlayerDeath = f);
let secondWind: (b: Beast) => boolean = () => false;
export const onSecondWind = (f: (b: Beast) => boolean) => (secondWind = f);

export function makeCarcass(model: Model, bites: number) {
	model.Parent = carcasses;
	model.SetAttribute(A.alive, false);
	model.SetAttribute(A.carcass, true);
	model.SetAttribute(A.bites, bites);
	model.SetAttribute(A.pose, "dead");
	const root = model.PrimaryPart;
	if (root) {
		root.Anchored = true;
		const p = root.Position;
		const g = math.max(groundAt(p.X, p.Z), WATER_LEVEL);
		// lying on its side
		root.CFrame = new CFrame(p.X, g + root.Size.X * 0.5, p.Z).mul(root.CFrame.Rotation).mul(CFrame.Angles(0, 0, math.pi / 2));
	}
	const hum = model.FindFirstChildOfClass("Humanoid");
	if (hum) hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
	task.delay(90, () => {
		if (model.Parent === carcasses) model.Destroy();
	});
}

export function die(b: Beast, cause: string, killer?: Beast) {
	if (b.dead) return;
	if (b.player && killer && secondWind(b)) {
		// Second Wind: the hunter still gets its meal (a carcass of the same animal), the player slips away
		const ghost = buildAnimal(b.species, b.coat, b.root.Position.sub(new Vector3(0, b.hum.HipHeight + b.root.Size.Y / 2, 0)), 0, "Carcass");
		ghost.humanoid.Health = 0;
		ghost.model.Parent = carcasses;
		makeCarcass(ghost.model, 2);
		b.root.CFrame = new CFrame(safeSpot(b.species).add(new Vector3(0, b.hum.HipHeight + b.root.Size.Y, 0)));
		b.hunger = 100;
		b.thirst = 100;
		b.stamina = 100;
		b.protectedUntil = now() + SPAWN_SHIELD;
		b.player.SetAttribute(P.shield, Workspace.GetServerTimeNow() + SPAWN_SHIELD);
		push(b.player, { kind: "secondWind" });
		toast(b, "Second Wind! You slipped away. Streak kept.", true);
		return;
	}
	b.dead = true;
	b.model.SetAttribute(A.alive, false);
	beasts.delete(b.model);
	if (b.hum.Health > 0) b.hum.Health = 0;
	if (b.player) {
		const pl = b.player;
		const prof = profiles.get(pl);
		const seconds = now() - b.bornAt;
		if (prof) {
			prof.longestLife = math.max(prof.longestLife, math.floor(seconds));
			markDirty(pl);
		}
		pl.Character = undefined;
		pl.SetAttribute(P.alive, undefined);
		onPlayerDeath(b, cause);
	}
	makeCarcass(b.model, killer ? 2 : 3);
}

// ---------------------------------------------------------------- actions
const browseReady = new Map<number, number>();
const rootsReady = new Map<number, number>();
const PATCH_REACH = 9,
	WATER_REACH = 12,
	CARCASS_REACH = 10,
	BURROW_REACH = 14,
	TREE_REACH = 10;

function busy(b: Beast, seconds: number, pose: string) {
	b.busyUntil = now() + seconds;
	b.model.SetAttribute(A.pose, pose);
	task.delay(seconds, () => {
		if (!b.dead && b.model.GetAttribute(A.pose) === pose) b.model.SetAttribute(A.pose, b.crouch ? "crouch" : "");
	});
}

export function nearestWater(pos: Vector3) {
	let best = world.waters[0],
		d = math.huge;
	for (const w of world.waters) {
		const dd = flat(w.pos.sub(pos)).Magnitude - w.radius;
		if (dd < d) {
			d = dd;
			best = w;
		}
	}
	return { water: best, edge: d };
}

/** can these hyenas take a zebra here: CLAN_SIZE hyenas (hunter included) within CLAN_RANGE m */
export function clanAround(h: Beast) {
	let n = 0;
	for (const [, o] of beasts) if (alive(o) && o.species === "hyena" && gap(o, h) <= CLAN_RANGE) n++;
	return n >= CLAN_SIZE;
}

/** what a predator can catch right now: in reach, in front, not shielded, hidden or in the air */
export function catchable(h: Beast, prey: Beast, t: number) {
	if (!alive(prey) || prey === h || !canEat(h.species, prey.species)) return false;
	if (prey.protectedUntil > t || prey.hideUntil > t || prey.airUntil > t) return false;
	if (gap(h, prey) > HALF[h.species] + HALF[prey.species] + REACH[h.species]) return false;
	if (bearing(h, prey) > 65) return false;
	if (h.species === "hyena" && prey.species === "zebra" && !clanAround(h)) return false;
	return true;
}

/** E: catch, scavenge, drink or eat, whichever fits where the animal is */
export function interact(b: Beast) {
	const t = now();
	if (b.dead || b.busyUntil > t || b.stunUntil > t || b.hideUntil > t) return;
	const a = ANIMALS[b.species];
	const pos = b.root.Position;
	if (a.predator) {
		// any catch ends the spawn shield
		b.protectedUntil = 0;
		let prey: Beast | undefined,
			best = math.huge;
		for (const [, o] of beasts)
			if (catchable(b, o, t) && gap(b, o) < best) {
				prey = o;
				best = gap(b, o);
			}
		if (prey) {
			const kind = prey.species;
			die(prey, `was caught by a ${a.name.lower()}.`, b);
			b.hunger = math.min(100, b.hunger + 65);
			busy(b, a.feed, "feed");
			reward(b, "hunt", kind);
			if (b.player) {
				const prof = profiles.get(b.player);
				if (prof) prof.hunts++;
			}
			return;
		}
		for (const c of carcasses.GetChildren()) {
			const m = c as Model,
				r = m.PrimaryPart;
			if (!r || ((m.GetAttribute(A.bites) as number | undefined) ?? 0) <= 0) continue;
			if (flat(r.Position.sub(pos)).Magnitude <= CARCASS_REACH && b.hunger < FULL) {
				const left = (m.GetAttribute(A.bites) as number) - 1;
				m.SetAttribute(A.bites, left);
				b.hunger = math.min(100, b.hunger + 35);
				busy(b, 3, "feed");
				reward(b, "scavenge");
				if (left <= 0) task.delay(3, () => m.Destroy());
				return;
			}
		}
	}
	const { edge } = nearestWater(pos);
	if (edge * 1 <= WATER_REACH) {
		if (b.thirst >= FULL) return toast(b, "You're not thirsty yet.");
		b.thirst = 100;
		busy(b, 2, "drink");
		reward(b, "drink");
		return;
	}
	if (!a.predator) {
		if (b.hunger >= FULL) return toast(b, "You're full. Come back when you're hungry.");
		if (a.foods.includes("grass"))
			for (const p of world.patches)
				if (p.readyAt <= t && flat(p.pos.sub(pos)).Magnitude <= PATCH_REACH) {
					p.readyAt = t + PATCH_REGROW;
					setPatchVisible(p, false);
					task.delay(PATCH_REGROW, () => setPatchVisible(p, true));
					b.hunger = math.min(100, b.hunger + 28);
					busy(b, 1.6, "eat");
					reward(b, "graze");
					return;
				}
		if (a.foods.includes("browse"))
			for (const [i, tr] of ipairs(world.trees))
				if ((browseReady.get(i) ?? 0) <= t && flat(tr.pos.sub(pos)).Magnitude <= TREE_REACH) {
					browseReady.set(i, t + 40);
					b.hunger = math.min(100, b.hunger + 24);
					busy(b, 1.6, "eat");
					reward(b, "browse");
					return;
				}
		if (a.foods.includes("roots"))
			for (const [i, br] of ipairs(world.burrows))
				if ((rootsReady.get(i) ?? 0) <= t && flat(br.pos.sub(pos)).Magnitude <= BURROW_REACH) {
					rootsReady.set(i, t + 35);
					b.hunger = math.min(100, b.hunger + 30);
					busy(b, 2, "eat");
					reward(b, "roots");
					return;
				}
		const where = b.species === "impala" ? "fresh green grass or an acacia" : b.species === "warthog" ? "fresh green grass or a burrow (roots)" : "a patch of fresh green grass";
		return toast(b, `Nothing to eat here: stand on ${where}.`);
	}
	toast(b, b.species === "hyena" ? "Nothing in reach. Prey must be right in front of you; a zebra needs two more hyenas close by." : "Nothing in reach. Get prey right in front of you, or find a carcass.");
}

/** Q: the species ability */
export function ability(b: Beast) {
	const t = now();
	if (b.dead || b.stunUntil > t || b.busyUntil > t) return;
	if (b.abilityReady > t) return toast(b, `${ANIMALS[b.species].ability} ready in ${math.ceil(b.abilityReady - t)} s.`);
	const cd = statsOf(b).cooldown;
	const used = () => {
		b.abilityReady = t + cd;
		b.player?.SetAttribute(P.abilityReady, Workspace.GetServerTimeNow() + cd);
	};
	switch (b.species) {
		case "lion":
			b.protectedUntil = 0;
			b.abilityUntil = t + 1.6;
			return used();
		case "leopard":
			b.protectedUntil = 0;
			b.abilityUntil = t + 4;
			b.model.SetAttribute("Stalking", true);
			task.delay(4, () => b.model.SetAttribute("Stalking", false));
			return used();
		case "hyena":
			b.abilityUntil = t + 6;
			b.stamina = 100;
			b.exhausted = false;
			return used();
		case "zebra": {
			let hit = 0;
			for (const [, o] of beasts)
				if (alive(o) && o !== b && canEat(o.species, "zebra") && gap(o, b) <= HALF.zebra + HALF[o.species] + 1.6 && bearing(b, o) > 110) {
					o.stunUntil = t + 2.5;
					o.model.SetAttribute(A.pose, "stun");
					task.delay(2.5, () => o.model.GetAttribute(A.pose) === "stun" && o.model.SetAttribute(A.pose, ""));
					toast(o, "Kicked by a zebra! Stunned.");
					if (!o.player) o.root.AssemblyLinearVelocity = flat(o.root.Position.sub(b.root.Position)).Unit.mul(60).add(new Vector3(0, 30, 0));
					hit++;
				}
			used();
			if (hit > 0) reward(b, "kick");
			else toast(b, "Missed: a kick only reaches a predator right behind you.");
			return;
		}
		case "impala":
			b.airUntil = t + 0.8;
			if (b.player) push(b.player, { kind: "leap" });
			else {
				const f = facing(b);
				b.hum.ChangeState(Enum.HumanoidStateType.Jumping);
				b.root.AssemblyLinearVelocity = f.mul(13.3 * STUDS).add(new Vector3(0, 74, 0));
			}
			return used();
		case "warthog": {
			let burrow: Vector3 | undefined;
			for (const br of world.burrows) if (flat(br.pos.sub(b.root.Position)).Magnitude <= BURROW_REACH) burrow = br.pos;
			if (!burrow) return toast(b, "No burrow close enough: get right next to one first.");
			b.hideUntil = t + 5;
			b.model.SetAttribute(A.pose, "hide");
			b.root.Anchored = true;
			for (const d of b.model.GetDescendants()) if (d.IsA("BasePart") && d !== b.root) d.Transparency = 1;
			task.delay(5, () => {
				if (b.dead) return;
				b.root.Anchored = false;
				for (const d of b.model.GetDescendants()) if (d.IsA("BasePart") && d !== b.root) d.Transparency = 0;
				b.model.SetAttribute(A.pose, "");
				if (b.player) pcall(() => b.root.SetNetworkOwner(b.player));
			});
			return used();
		}
	}
}

// ---------------------------------------------------------------- body upkeep, every tick
export function upkeep(b: Beast, dt: number) {
	const t = now();
	const a = ANIMALS[b.species];
	const st = statsOf(b);
	b.thirst = math.max(0, b.thirst - dt * THIRST_RATE);
	b.hunger = math.max(0, b.hunger - dt * a.hungerRate * (b.thirst <= 0 ? 2 : 1));
	if (b.hunger <= 0) {
		b.hum.Health -= dt * 4;
		if (b.hum.Health <= 0) return die(b, b.thirst <= 0 ? "died of thirst." : "starved.");
	} else if (b.hum.Health < b.hum.MaxHealth) b.hum.Health = math.min(b.hum.MaxHealth, b.hum.Health + dt * 2);

	const speed = flat(b.root.AssemblyLinearVelocity).Magnitude / STUDS;
	const tireless = b.species === "hyena" && b.abilityUntil > t;
	const sprinting = b.gear === "sprint" && !b.exhausted && speed > a.run * 1.05;
	if (tireless) b.stamina = 100;
	else if (sprinting) b.stamina -= (100 / st.sprintTime) * dt;
	else b.stamina += (100 / st.recover) * dt * (speed > a.run * 0.8 ? 0.4 : 1);
	b.stamina = math.clamp(b.stamina, 0, 100);
	if (b.stamina <= 0) b.exhausted = true;
	if (b.exhausted && b.stamina >= 30) b.exhausted = false;

	let ws: number;
	if (b.busyUntil > t || b.stunUntil > t || b.hideUntil > t) ws = 0;
	else if (b.crouch || b.gear === "stalk") ws = 1.6;
	else if (b.gear === "still") ws = 0;
	else if (b.gear === "walk") ws = 1.4;
	else if (b.gear === "sprint" && !b.exhausted) ws = st.sprint * (b.species === "lion" && b.abilityUntil > t ? 1.12 : 1);
	else ws = b.species === "lion" && b.abilityUntil > t ? st.sprint : st.run;
	b.hum.WalkSpeed = ws * STUDS;

	// minutes alive pay out, and the streak grows
	const mins = math.floor((t - b.bornAt) / 60);
	if (mins > b.paidMinutes) {
		b.paidMinutes = mins;
		reward(b, "minute");
	}
	if (b.player) {
		b.player.SetAttribute(P.hunger, math.floor(b.hunger));
		b.player.SetAttribute(P.thirst, math.floor(b.thirst));
		b.player.SetAttribute(P.stamina, math.floor(b.stamina));
	}
	if (b.dead) return;
	// threats: a prey animal that shook off a close predator for 3 s has escaped
	if (!a.predator) {
		let close = math.huge,
			hunted = math.huge;
		for (const [, o] of beasts)
			if (alive(o) && canEat(o.species, b.species) && o.busyUntil < t) {
				const d = gap(o, b);
				if (d < close) close = d;
				// only a predator that is after you counts towards an escape (a resting lion isn't a chase)
				const after = o.player ? flat(o.root.AssemblyLinearVelocity).Magnitude / STUDS > 3 : o.target === b && (o.mood === "chase" || o.mood === "stalk");
				if (after && d < hunted) hunted = d;
			}
		if (hunted < 14) b.threatAt = t;
		else if (b.threatAt > 0 && t - b.threatAt > 3 && close > 22) {
			b.threatAt = 0;
			reward(b, "escape");
			if (b.player) {
				const prof = profiles.get(b.player);
				if (prof) prof.escapes++;
			}
		}
		b.player?.SetAttribute(P.danger, close < 30 ? math.floor(close) : undefined);
	}
}

export const playerBeast = (pl: Player) => {
	const m = pl.Character;
	return m ? beasts.get(m) : undefined;
};
export const allPlayers = () => Players.GetPlayers();
