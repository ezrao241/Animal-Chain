// Procedural animation for every animal near the camera (players and wildlife): legs swing in a walk or a gallop at
// a rate set by speed, the body bobs, the head drops to graze, drink or feed, and the tail sways. Also outlines the
// animals that matter to you (Keen Senses gamepass widens the range).
import { Players, RunService, Workspace } from "@rbxts/services";
import { stats, levelOf } from "shared/economy";
import { A } from "shared/net";
import { state } from "./state";
import { ANIMALS, STUDS, canEat, type Species } from "shared/species";

const player = Players.LocalPlayer;
const animals = Workspace.WaitForChild("Animals") as Folder;

interface Rig {
	joints: Motor6D[];
	phase: number;
	neckUp: number;
}
const rigs = new Map<Model, Rig>();
const GALLOP: Record<string, number> = { LegFL: 0, LegFR: 0.12, LegBL: 0.55, LegBR: 0.67 };

function rigOf(m: Model) {
	let r = rigs.get(m);
	if (!r) {
		const joints: Motor6D[] = [];
		for (const d of m.GetDescendants()) if (d.IsA("Motor6D")) joints.push(d);
		r = { joints, phase: math.random(), neckUp: 0 };
		rigs.set(m, r);
		m.Destroying.Connect(() => rigs.delete(m));
	}
	return r;
}

RunService.Stepped.Connect((_, dt) => {
	const cam = Workspace.CurrentCamera;
	if (!cam) return;
	const eye = cam.CFrame.Position;
	const t = os.clock();
	for (const c of animals.GetChildren()) {
		const m = c as Model;
		const root = m.PrimaryPart;
		if (!root) continue;
		if (root.Position.sub(eye).Magnitude > 420) continue;
		const species = m.GetAttribute(A.species) as Species | undefined;
		if (!species) continue;
		const a = ANIMALS[species];
		const rig = rigOf(m);
		const v = root.AssemblyLinearVelocity;
		const speed = new Vector3(v.X, 0, v.Z).Magnitude / STUDS;
		const moving = speed > 0.3;
		const gallop = speed > a.run * 0.85;
		const freq = moving ? math.clamp(0.8 + speed * 0.11, 0.8, 2.6) : 0;
		rig.phase = (rig.phase + freq * dt) % 1;
		const amp = moving ? math.clamp(0.25 + (speed / a.sprint) * 0.75, 0.25, 0.85) : 0;
		const pose = m.GetAttribute(A.pose) as string | undefined;
		const headDown = pose === "eat" || pose === "drink" || pose === "feed";
		const low = pose === "crouch" || pose === "rest";
		rig.neckUp += ((headDown ? -1.1 : low ? -0.35 : 0) - rig.neckUp) * math.min(1, dt * 6);
		for (const j of rig.joints) {
			const n = j.Name;
			if (n.sub(1, 3) === "Leg") {
				const off = gallop ? GALLOP[n] ?? 0 : ((j.GetAttribute("Swing") as number | undefined) ?? 0);
				const s = math.sin((rig.phase + off) * math.pi * 2);
				j.Transform = CFrame.Angles(s * amp * (gallop ? 1.1 : 0.8), 0, 0);
			} else if (n === "Body") {
				const bob = moving ? math.abs(math.sin(rig.phase * math.pi * 2)) * 0.06 * STUDS * amp : math.sin(t * 1.6) * 0.008 * STUDS;
				const pitch = gallop ? math.sin(rig.phase * math.pi * 2) * 0.05 : 0;
				j.Transform = new CFrame(0, bob - (low ? 0.14 * STUDS : 0), 0).mul(CFrame.Angles(pitch, 0, 0));
			} else if (n === "Neck") {
				const nod = moving ? math.sin(rig.phase * math.pi * 4) * 0.06 : math.sin(t * 0.7) * 0.04;
				j.Transform = CFrame.Angles(rig.neckUp + nod, headDown ? 0 : math.sin(t * 0.3 + rig.phase) * 0.15, 0);
			} else if (n === "Tail") {
				j.Transform = CFrame.Angles(moving ? -0.3 * amp : 0, 0, math.sin(t * (moving ? 6 : 1.8)) * 0.3);
			}
		}
	}
});

// ---------------------------------------------------------------- outlines: threats in red, prey in gold

const pool: Highlight[] = [];
for (let i = 0; i < 12; i++) {
	const h = new Instance("Highlight");
	h.DepthMode = Enum.HighlightDepthMode.AlwaysOnTop;
	h.FillTransparency = 0.8;
	h.OutlineTransparency = 0.1;
	h.Enabled = false;
	h.Parent = Workspace.CurrentCamera ?? Workspace;
	pool.push(h);
}

task.spawn(() => {
	for (;;) {
		task.wait(0.25);
		const me = player.Character;
		const mySpecies = me?.GetAttribute(A.species) as Species | undefined;
		const myRoot = me?.PrimaryPart;
		const found: { m: Model; d: number; threat: boolean }[] = [];
		if (me && mySpecies && myRoot) {
			const profile = state.profile;
			const passes = profile?.passes ?? {};
			const range = stats(mySpecies, { passes, level: levelOf(profile?.xp[mySpecies] ?? 0) }).senses * STUDS;
			for (const c of animals.GetChildren()) {
				const m = c as Model;
				const r = m.PrimaryPart;
				const s = m.GetAttribute(A.species) as Species | undefined;
				if (m === me || !r || !s || m.GetAttribute(A.alive) !== true || m.GetAttribute(A.pose) === "hide") continue;
				const d = r.Position.sub(myRoot.Position).Magnitude;
				if (d > range) continue;
				const threat = canEat(s, mySpecies);
				if (!threat && !canEat(mySpecies, s)) continue;
				// without Keen Senses a stalking or crouched predator shows only up close
				const sneaking = m.GetAttribute("Stalking") === true || m.GetAttribute(A.pose) === "crouch";
				if (threat && sneaking && !passes.senses && d > 8 * STUDS) continue;
				found.push({ m, d, threat });
			}
		}
		found.sort((a, b) => a.d < b.d);
		for (let i = 0; i < pool.size(); i++) {
			const h = pool[i],
				f = found[i];
			if (f) {
				h.Adornee = f.m;
				h.OutlineColor = f.threat ? Color3.fromRGB(230, 70, 50) : Color3.fromRGB(240, 200, 90);
				h.FillColor = h.OutlineColor;
				h.Enabled = true;
			} else {
				h.Enabled = false;
				h.Adornee = undefined;
			}
		}
	}
});
