// Computer-controlled wildlife, a simpler port of the web game's grazer/hunter AI (lib/game.ts steer): grazers drink,
// graze near water, keep to their herd and flee when they notice a predator (herd alarm spreads it); predators rest
// when fed, stalk to charging distance, chase while their stamina lasts and give up after that, and scavenge carcasses.
import { Workspace } from "@rbxts/services";
import { WILDLIFE } from "shared/config";
import { A } from "shared/net";
import { ANIMALS, STUDS, canEat, type Species } from "shared/species";
import { ability, alive, beasts, bearing, catchable, clanAround, flat, gap, interact, nearestWater, now, spawn, type Beast } from "./beasts";
import { HALF_X, HALF_Z, world } from "./world";

/** metres at which a grazer notices a predator: walking in the open, crouched/stalking, charging (game rule; lions
 *  seldom charge from beyond about 30 m, LionAlert) */
const NOTICE = { open: 34, crouched: 12, charging: 45 };
/** metres from which each hunter breaks from stalk into a chase */
const CHARGE_FROM: Record<Species, number> = { lion: 28, leopard: 14, hyena: 60, zebra: 0, impala: 0, warthog: 0 };
const HUNGRY: Record<Species, number> = { lion: 70, leopard: 70, hyena: 75, zebra: 70, impala: 70, warthog: 70 };

const rng = new Random();
const studs = (m: number) => m * STUDS;

function noticeRange(prey: Beast, hunter: Beast) {
	const t = now();
	let r = NOTICE.open;
	const pose = hunter.model.GetAttribute(A.pose);
	if (hunter.crouch || hunter.gear === "stalk" || pose === "crouch") r = NOTICE.crouched;
	const speed = flat(hunter.root.AssemblyLinearVelocity).Magnitude / STUDS;
	if (speed > ANIMALS[hunter.species].run * 1.1) r = NOTICE.charging;
	if (hunter.species === "leopard" && hunter.abilityUntil > t) r /= 3;
	// prey with its head down grazing or drinking notices less
	if (prey.busyUntil > t) r *= 0.6;
	return r;
}

function steer(b: Beast, dir: Vector3) {
	let d = flat(dir);
	if (d.Magnitude < 0.01) {
		b.hum.Move(Vector3.zero);
		return;
	}
	d = d.Unit;
	// look ahead for trunks and rock; turn away from what is in the way
	const params = new RaycastParams();
	params.FilterType = Enum.RaycastFilterType.Exclude;
	params.FilterDescendantsInstances = [Workspace.FindFirstChild("Animals")!, Workspace.FindFirstChild("Carcasses")!];
	const from = b.root.Position;
	const hit = Workspace.Raycast(from, d.mul(14), params);
	if (hit && hit.Normal.Y < 0.55) {
		const side = new Vector3(-d.Z, 0, d.X);
		d = d.add(side.mul(side.Dot(hit.Normal) > 0 ? 1.4 : -1.4)).Unit;
	}
	// keep away from the map edge
	const p = b.root.Position;
	if (math.abs(p.X) > HALF_X - 60) d = d.add(new Vector3(-math.sign(p.X), 0, 0)).Unit;
	if (math.abs(p.Z) > HALF_Z - 60) d = d.add(new Vector3(0, 0, -math.sign(p.Z))).Unit;
	b.hum.Move(d);
}

const toward = (b: Beast, at: Vector3) => flat(at.sub(b.root.Position));

function wander(b: Beast, t: number) {
	if (!b.goal || flat(b.goal.sub(b.root.Position)).Magnitude < 10 || t > b.moodUntil) {
		const a = rng.NextNumber(0, math.pi * 2),
			d = rng.NextNumber(20, 110);
		b.goal = b.home.add(new Vector3(math.cos(a) * d, 0, math.sin(a) * d));
		const { water, edge } = nearestWater(b.goal);
		if (edge < 6) b.goal = water.pos.add(flat(b.goal.sub(water.pos)).Unit.mul(water.radius + 20));
		b.moodUntil = t + rng.NextNumber(8, 20);
	}
	b.mood = "wander";
	b.gear = "walk";
	b.crouch = false;
	steer(b, toward(b, b.goal));
}

function grazer(b: Beast, t: number) {
	// 1. a predator noticed, or a herd-mate's alarm
	let threat: Beast | undefined,
		td = math.huge;
	for (const [, o] of beasts) {
		if (!alive(o) || o === b) continue;
		if (canEat(o.species, b.species)) {
			const d = gap(o, b);
			if (d < noticeRange(b, o) && d < td) {
				threat = o;
				td = d;
			}
		} else if (o.species === b.species && !o.player && o.mood === "flee" && o.target && gap(o, b) < 25) {
			const d = gap(o.target, b);
			if (d < td + 15) {
				threat = o.target;
				td = d;
			}
		}
	}
	if (threat) {
		b.mood = "flee";
		b.target = threat;
		b.gear = "sprint";
		b.model.SetAttribute(A.pose, "");
		const away = flat(b.root.Position.sub(threat.root.Position)).Unit;
		const jink = new Vector3(-away.Z, 0, away.X).mul(rng.NextNumber(-0.5, 0.5));
		let dir = away.add(jink);
		if (b.species === "zebra" && td < 4.5 && bearing(b, threat) > 110 && b.abilityReady <= t) ability(b);
		if (b.species === "impala" && td < 6 && b.abilityReady <= t) ability(b);
		if (b.species === "warthog") {
			let best: Vector3 | undefined,
				bd = math.huge;
			for (const br of world.burrows) {
				const d = flat(br.pos.sub(b.root.Position)).Magnitude;
				if (d < bd) {
					bd = d;
					best = br.pos;
				}
			}
			if (best && bd < 14 && b.abilityReady <= t) ability(b);
			else if (best && bd < studs(40)) dir = toward(b, best);
		}
		steer(b, dir);
		return;
	}
	if (b.mood === "flee") {
		b.mood = "wander";
		b.target = undefined;
		b.home = b.root.Position;
	}
	if (b.busyUntil > t) return steer(b, Vector3.zero);
	// 2. thirst
	if (b.thirst < 45) {
		const { water, edge } = nearestWater(b.root.Position);
		b.mood = "drink";
		b.gear = edge > 80 ? "run" : "walk";
		if (edge <= 10) {
			steer(b, Vector3.zero);
			interact(b);
		} else steer(b, toward(b, water.pos));
		return;
	}
	// 3. hunger: the nearest grown patch (impala also browse acacias, warthogs dig roots at burrows)
	if (b.hunger < HUNGRY[b.species]) {
		let goal: Vector3 | undefined,
			gd = studs(90);
		for (const p of world.patches) {
			const d = flat(p.pos.sub(b.root.Position)).Magnitude;
			if (p.readyAt <= t && d < gd) {
				gd = d;
				goal = p.pos;
			}
		}
		if (b.species === "impala")
			for (const tr of world.trees) {
				const d = flat(tr.pos.sub(b.root.Position)).Magnitude;
				if (d < gd) {
					gd = d;
					goal = tr.pos;
				}
			}
		if (b.species === "warthog")
			for (const br of world.burrows) {
				const d = flat(br.pos.sub(b.root.Position)).Magnitude;
				if (d < gd) {
					gd = d;
					goal = br.pos;
				}
			}
		if (goal) {
			b.mood = "graze";
			b.gear = "walk";
			if (gd <= 8) {
				steer(b, Vector3.zero);
				interact(b);
				b.home = b.root.Position;
			} else steer(b, toward(b, goal));
			return;
		}
	}
	wander(b, t);
}

function hunter(b: Beast, t: number) {
	if (b.busyUntil > t || b.stunUntil > t) return steer(b, Vector3.zero);
	const a = ANIMALS[b.species];
	if (b.thirst < 40 && b.mood !== "chase") {
		const { water, edge } = nearestWater(b.root.Position);
		b.mood = "drink";
		b.gear = "walk";
		if (edge <= 10) {
			steer(b, Vector3.zero);
			interact(b);
		} else steer(b, toward(b, water.pos));
		return;
	}
	if (b.hunger >= HUNGRY[b.species] && b.mood !== "chase") {
		b.target = undefined;
		if (b.mood !== "rest" && b.mood !== "wander") b.moodUntil = 0;
		if (t > b.moodUntil) {
			b.mood = rng.NextNumber() < 0.6 ? "rest" : "wander";
			b.moodUntil = t + rng.NextNumber(10, 25);
			b.goal = undefined;
		}
		if (b.mood === "rest") {
			b.gear = "still";
			b.model.SetAttribute(A.pose, "rest");
			return steer(b, Vector3.zero);
		}
		b.model.SetAttribute(A.pose, "");
		return wander(b, t);
	}
	b.model.SetAttribute(A.pose, "");
	// a carcass close by is an easy meal
	if (b.mood !== "chase")
		for (const c of (Workspace.FindFirstChild("Carcasses") as Folder).GetChildren()) {
			const m = c as Model,
				r = m.PrimaryPart;
			if (!r || ((m.GetAttribute(A.bites) as number | undefined) ?? 0) <= 0) continue;
			const d = flat(r.Position.sub(b.root.Position)).Magnitude;
			if (d < studs(60)) {
				b.mood = "scavenge";
				b.gear = "run";
				if (d <= 9) {
					steer(b, Vector3.zero);
					interact(b);
				} else steer(b, toward(b, r.Position));
				return;
			}
		}
	// keep or pick a target
	let prey = b.target;
	if (!prey || !alive(prey) || prey.hideUntil > t || gap(b, prey) > 100) {
		prey = undefined;
		let pd = 90;
		for (const [, o] of beasts) {
			if (!alive(o) || !canEat(b.species, o.species) || o.protectedUntil > t || o.hideUntil > t) continue;
			if (b.species === "hyena" && o.species === "zebra" && !clanAround(b)) continue;
			// lions and hyenas favour zebra (web game PREFERENCE)
			const d = gap(b, o) * (o.species === "zebra" && b.species !== "leopard" ? 0.75 : 1);
			if (d < pd) {
				pd = d;
				prey = o;
			}
		}
		b.target = prey;
		if (prey) {
			b.mood = "stalk";
			b.chaseStart = 0;
		}
	}
	if (!prey) return wander(b, t);
	const d = gap(b, prey);
	if (b.mood === "stalk") {
		b.gear = "stalk";
		b.crouch = true;
		b.model.SetAttribute(A.pose, "crouch");
		if (b.species === "leopard" && d < 25 && b.abilityReady <= t) ability(b);
		if (d < CHARGE_FROM[b.species] || (prey.mood === "flee" && d < CHARGE_FROM[b.species] * 1.6)) {
			b.mood = "chase";
			b.chaseStart = t;
			b.crouch = false;
			b.model.SetAttribute(A.pose, "");
			if (b.species === "lion" && b.abilityReady <= t) ability(b);
		}
	}
	if (b.mood === "chase") {
		b.gear = "sprint";
		if (b.species === "hyena" && b.stamina < 30 && b.abilityReady <= t) ability(b);
		if (catchable(b, prey, t)) interact(b);
		// spent, or too long: give up and rest (lions can't hold top speed past about 100 to 200 m, LionAlert)
		if (b.exhausted || t - b.chaseStart > (b.species === "hyena" ? 50 : 14) || d > 70) {
			b.mood = "rest";
			b.moodUntil = t + rng.NextNumber(8, 14);
			b.target = undefined;
			b.gear = "still";
			b.crouch = false;
			b.hunger = math.min(b.hunger, HUNGRY[b.species] - 1);
			return steer(b, Vector3.zero);
		}
	}
	// lead the prey a little
	const lead = prey.root.Position.add(flat(prey.root.AssemblyLinearVelocity).mul(math.min(0.6, d / 30)));
	steer(b, toward(b, lead));
	if (b.mood === "rest" && t < b.moodUntil) steer(b, Vector3.zero);
	void a;
}

export function think(b: Beast) {
	const t = now();
	if (b.player || !alive(b)) return;
	if (b.stunUntil > t) return b.hum.Move(Vector3.zero);
	if (ANIMALS[b.species].predator) hunter(b, t);
	else grazer(b, t);
}

/** keep the wildlife numbers topped up (a dead animal is replaced after a short while, out of sight of predators) */
const pending = new Map<Species, number>();
export function topUp() {
	const counts = new Map<Species, number>();
	for (const [, b] of beasts) if (!b.player && alive(b)) counts.set(b.species, (counts.get(b.species) ?? 0) + 1);
	const t = now();
	for (const [s, want] of pairs(WILDLIFE as Record<Species, number>)) {
		const have = counts.get(s) ?? 0;
		if (have >= want) {
			pending.delete(s);
			continue;
		}
		const due = pending.get(s);
		if (due === undefined) pending.set(s, t + 12);
		else if (t >= due) {
			spawn(s, 0);
			pending.delete(s);
		}
	}
}

export function populate() {
	for (const [s, n] of pairs(WILDLIFE as Record<Species, number>)) for (let i = 0; i < n; i++) spawn(s, 0);
}
