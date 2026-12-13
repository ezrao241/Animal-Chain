// Builds the six animals from smooth ellipsoid parts (no uploaded meshes needed) at real size: 1 m = STUDS studs.
// Each animal is a Humanoid rig: an invisible box root that the Humanoid walks, a torso on a Motor6D (breathing and
// bob), four legs, a neck carrying the head, and a tail, all on Motor6Ds that client/animate.client.ts swings each
// frame. Body measurements are rounded adult sizes (shoulder height, head-and-body length) for the look of the
// models, not measured data; colours follow the natural coats in shared/passes.ts COATS.
import { A } from "shared/net";
import { STUDS, type Species } from "shared/species";

interface Spec {
	/** metres: head-and-body length, torso height and width, shoulder height */
	len: number;
	bodyH: number;
	bodyW: number;
	shoulder: number;
	neckLen: number;
	neckW: number;
	/** neck angle above horizontal, radians */
	neckUp: number;
	headL: number;
	headH: number;
	headW: number;
	legW: number;
	/** front legs longer than hind legs (hyena) */
	frontLeg: number;
	tailLen: number;
	earSize: number;
}

const SPECS: Record<Species, Spec> = {
	lion: { len: 2.1, bodyH: 0.78, bodyW: 0.62, shoulder: 1.15, neckLen: 0.45, neckW: 0.42, neckUp: 0.35, headL: 0.5, headH: 0.38, headW: 0.36, legW: 0.2, frontLeg: 1, tailLen: 0.9, earSize: 0.1 },
	leopard: { len: 1.45, bodyH: 0.46, bodyW: 0.36, shoulder: 0.7, neckLen: 0.3, neckW: 0.24, neckUp: 0.3, headL: 0.3, headH: 0.22, headW: 0.22, legW: 0.12, frontLeg: 1, tailLen: 0.85, earSize: 0.07 },
	hyena: { len: 1.4, bodyH: 0.55, bodyW: 0.4, shoulder: 0.82, neckLen: 0.35, neckW: 0.3, neckUp: 0.4, headL: 0.36, headH: 0.27, headW: 0.26, legW: 0.13, frontLeg: 1.12, tailLen: 0.32, earSize: 0.09 },
	zebra: { len: 2.25, bodyH: 0.82, bodyW: 0.58, shoulder: 1.3, neckLen: 0.75, neckW: 0.32, neckUp: 0.85, headL: 0.6, headH: 0.28, headW: 0.24, legW: 0.15, frontLeg: 1, tailLen: 0.5, earSize: 0.1 },
	impala: { len: 1.35, bodyH: 0.46, bodyW: 0.32, shoulder: 0.88, neckLen: 0.45, neckW: 0.18, neckUp: 0.9, headL: 0.32, headH: 0.16, headW: 0.14, legW: 0.08, frontLeg: 1, tailLen: 0.3, earSize: 0.09 },
	warthog: { len: 1.25, bodyH: 0.55, bodyW: 0.45, shoulder: 0.7, neckLen: 0.18, neckW: 0.34, neckUp: 0.1, headL: 0.45, headH: 0.3, headW: 0.32, legW: 0.11, frontLeg: 1, tailLen: 0.38, earSize: 0.07 },
};

interface Palette {
	body: Color3;
	belly: Color3;
	dark: Color3;
	mane?: Color3;
	marks?: "rosettes" | "spots" | "stripes" | "dots";
	markColor?: Color3;
	face?: Color3;
}
const rgb = (r: number, g: number, b: number) => Color3.fromRGB(r, g, b);

/** [species][coat] colours; coat 0 is the usual one */
const PALETTES: Record<Species, Palette[]> = {
	lion: [
		{ body: rgb(196, 152, 88), belly: rgb(226, 196, 146), dark: rgb(60, 42, 30), mane: rgb(150, 98, 46) },
		{ body: rgb(190, 146, 84), belly: rgb(222, 192, 142), dark: rgb(40, 28, 20), mane: rgb(44, 30, 22) },
		{ body: rgb(236, 224, 200), belly: rgb(246, 238, 222), dark: rgb(120, 100, 86), mane: rgb(222, 206, 176) },
	],
	leopard: [
		{ body: rgb(214, 168, 92), belly: rgb(240, 226, 196), dark: rgb(40, 30, 22), marks: "rosettes", markColor: rgb(36, 28, 22) },
		{ body: rgb(204, 128, 82), belly: rgb(236, 214, 186), dark: rgb(110, 54, 34), marks: "rosettes", markColor: rgb(120, 56, 36) },
		{ body: rgb(30, 28, 30), belly: rgb(40, 38, 40), dark: rgb(16, 15, 16), marks: "rosettes", markColor: rgb(14, 13, 14) },
	],
	hyena: [
		{ body: rgb(176, 150, 110), belly: rgb(196, 176, 140), dark: rgb(50, 40, 32), marks: "spots", markColor: rgb(70, 52, 40) },
		{ body: rgb(160, 140, 112), belly: rgb(180, 164, 136), dark: rgb(70, 60, 50), marks: "spots", markColor: rgb(122, 100, 80) },
		{ body: rgb(212, 190, 150), belly: rgb(226, 208, 172), dark: rgb(70, 56, 44), marks: "spots", markColor: rgb(96, 74, 56) },
	],
	zebra: [
		{ body: rgb(238, 234, 224), belly: rgb(242, 238, 230), dark: rgb(24, 22, 22), marks: "stripes", markColor: rgb(22, 20, 20) },
		{ body: rgb(236, 230, 214), belly: rgb(240, 236, 226), dark: rgb(50, 44, 40), marks: "stripes", markColor: rgb(92, 80, 70) },
		{ body: rgb(34, 30, 30), belly: rgb(40, 36, 36), dark: rgb(20, 18, 18), marks: "dots", markColor: rgb(236, 232, 222) },
	],
	impala: [
		{ body: rgb(184, 112, 62), belly: rgb(240, 232, 218), dark: rgb(40, 30, 26), face: rgb(170, 104, 60) },
		{ body: rgb(180, 108, 60), belly: rgb(240, 232, 218), dark: rgb(30, 24, 22), face: rgb(36, 28, 24) },
	],
	warthog: [
		{ body: rgb(112, 100, 92), belly: rgb(126, 114, 104), dark: rgb(52, 44, 40), mane: rgb(78, 66, 58) },
		{ body: rgb(150, 82, 56), belly: rgb(160, 92, 64), dark: rgb(70, 40, 30), mane: rgb(92, 56, 40) },
		{ body: rgb(190, 170, 128), belly: rgb(200, 182, 142), dark: rgb(96, 82, 62), mane: rgb(120, 102, 78) },
	],
};

export const coatCount = (s: Species) => PALETTES[s].size();

function blob(name: string, size: Vector3, color: Color3, parent: Instance, material: Enum.Material = Enum.Material.Fabric) {
	const p = new Instance("Part");
	p.Name = name;
	p.Size = size;
	p.Color = color;
	p.Material = material;
	p.TopSurface = Enum.SurfaceType.Smooth;
	p.BottomSurface = Enum.SurfaceType.Smooth;
	p.CanCollide = false;
	p.CanTouch = false;
	p.Massless = true;
	p.CastShadow = true;
	const m = new Instance("SpecialMesh");
	m.MeshType = Enum.MeshType.Sphere;
	m.Parent = p;
	p.Parent = parent;
	return p;
}

/** weld `part` to `to` at offset `cf` (in `to`'s space) */
function stick(part: BasePart, to: BasePart, cf: CFrame) {
	part.CFrame = to.CFrame.mul(cf);
	const w = new Instance("Weld");
	w.Part0 = to;
	w.Part1 = part;
	w.C0 = cf;
	w.Parent = part;
	return part;
}

/** a Motor6D joint: Part1 sits at `jointOn0` in Part0's space and `jointOn1` in its own */
function joint(name: string, p0: BasePart, p1: BasePart, jointOn0: CFrame, jointOn1: CFrame, swing = 0, amp = 0) {
	p1.CFrame = p0.CFrame.mul(jointOn0).mul(jointOn1.Inverse());
	const m = new Instance("Motor6D");
	m.Name = name;
	m.Part0 = p0;
	m.Part1 = p1;
	m.C0 = jointOn0;
	m.C1 = jointOn1;
	m.SetAttribute("Swing", swing);
	m.SetAttribute("Amp", amp);
	m.Parent = p0;
	return m;
}

const rand = new Random();

/** dark marks laid on the surface of an ellipsoid part (rosettes / spots / dots) */
function marks(on: BasePart, count: number, size: number, color: Color3, parent: Instance, topOnly: boolean) {
	const a = on.Size.X / 2,
		b = on.Size.Y / 2,
		c = on.Size.Z / 2;
	for (let i = 0; i < count; i++) {
		const t = rand.NextNumber(-0.85, 0.85);
		const th = topOnly ? rand.NextNumber(-0.25, math.pi + 0.25) : rand.NextNumber(0, math.pi * 2);
		const r = math.sqrt(1 - t * t);
		const pos = new Vector3(a * math.cos(th) * r, b * math.sin(th) * r, c * t);
		const n = new Vector3(pos.X / (a * a), pos.Y / (b * b), pos.Z / (c * c)).Unit;
		const s = size * rand.NextNumber(0.7, 1.3);
		const spot = blob("Mark", new Vector3(s, s * rand.NextNumber(0.7, 1), s * 0.35), color, parent, Enum.Material.SmoothPlastic);
		stick(spot, on, CFrame.lookAt(pos.sub(n.mul(s * 0.08)), pos.add(n)));
	}
}

/** stripe rings round an ellipsoid part: thin discs a touch wider than the cross-section show only as bands */
function stripes(on: BasePart, count: number, color: Color3, parent: Instance, axis: "Z" | "Y") {
	const a = on.Size.X / 2,
		b = on.Size.Y / 2,
		c = on.Size.Z / 2;
	for (let i = 0; i < count; i++) {
		const t = -0.82 + (1.64 * (i + 0.5)) / count;
		const r = math.sqrt(1 - t * t) * 1.04;
		const ring =
			axis === "Z"
				? blob("Stripe", new Vector3(a * 2 * r, b * 2 * r, on.Size.Z * 0.045), color, parent, Enum.Material.SmoothPlastic)
				: blob("Stripe", new Vector3(a * 2 * r, on.Size.Y * 0.06, c * 2 * r), color, parent, Enum.Material.SmoothPlastic);
		stick(ring, on, axis === "Z" ? new CFrame(0, 0, c * t) : new CFrame(0, b * t, 0));
	}
}

export interface BuiltAnimal {
	model: Model;
	root: BasePart;
	humanoid: Humanoid;
	head: BasePart;
}

/** Build an animal of `species` wearing coat `coat`, standing at `at` (ground position) facing `yaw`. */
export function buildAnimal(species: Species, coat: number, at: Vector3, yaw: number, name: string): BuiltAnimal {
	const sp = SPECS[species];
	const pal = PALETTES[species][coat] ?? PALETTES[species][0];
	const S = STUDS;
	const len = sp.len * S,
		bh = sp.bodyH * S,
		bw = sp.bodyW * S;
	const cy = (sp.shoulder - sp.bodyH * 0.45) * S; // torso centre height above ground
	const model = new Instance("Model");
	model.Name = name;

	const root = new Instance("Part");
	root.Name = "HumanoidRootPart";
	root.Size = new Vector3(bw, bh, len * 0.85);
	root.Transparency = 1;
	root.CanCollide = true;
	root.CanTouch = true;
	root.TopSurface = Enum.SurfaceType.Smooth;
	root.BottomSurface = Enum.SurfaceType.Smooth;
	root.CustomPhysicalProperties = new PhysicalProperties(0.7, 0.3, 0, 1, 1);
	root.CFrame = new CFrame(at.add(new Vector3(0, cy, 0))).mul(CFrame.Angles(0, yaw, 0));
	root.Parent = model;

	const torso = blob("Torso", new Vector3(bw, bh, len), pal.body, model);
	joint("Body", root, torso, new CFrame(), new CFrame());
	const belly = blob("Belly", new Vector3(bw * 0.9, bh * 0.6, len * 0.8), pal.belly, model);
	stick(belly, torso, new CFrame(0, -bh * 0.2, 0));
	if (species !== "zebra") {
		// a deeper chest and a rounder rump give the outline its shape
		const chest = blob("Chest", new Vector3(bw * 1.04, bh * (species === "hyena" ? 1.15 : 1.06), len * 0.5), pal.body, model);
		stick(chest, torso, new CFrame(0, species === "hyena" ? bh * 0.08 : 0, -len * 0.22));
		const rump = blob("Rump", new Vector3(bw * 0.98, bh * (species === "hyena" ? 0.85 : 0.98), len * 0.45), pal.body, model);
		stick(rump, torso, new CFrame(0, species === "hyena" ? -bh * 0.1 : 0, len * 0.26));
	}
	if (pal.marks === "rosettes") marks(torso, 46, 0.11 * S, pal.markColor!, model, false);
	if (pal.marks === "spots") marks(torso, 26, 0.1 * S, pal.markColor!, model, true);
	if (pal.marks === "dots") marks(torso, 60, 0.07 * S, pal.markColor!, model, false);
	if (pal.marks === "stripes") stripes(torso, 11, pal.markColor!, model, "Z");

	// legs: a thigh/upper leg on the hip joint, a slimmer lower leg and a hoof or paw
	const hipY = -bh * 0.12;
	const hoofed = species === "zebra" || species === "impala" || species === "warthog";
	const legs: [string, number, number, number][] = [
		["LegFL", -1, -1, 0],
		["LegFR", 1, -1, 0.5],
		["LegBL", -1, 1, 0.5],
		["LegBR", 1, 1, 0],
	];
	for (const [n, sx, sz, phase] of legs) {
		const front = sz < 0;
		const hipWorld = cy + hipY;
		const legLen = front ? hipWorld : hipWorld * (2 - sp.frontLeg);
		const hz = sz * len * 0.33,
			hx = sx * bw * 0.27;
		const yOff = front ? 0 : legLen - hipWorld; // hind hips of a hyena sit lower
		const upperLen = legLen * 0.62;
		const upper = blob(n, new Vector3(sp.legW * S * 1.25, upperLen, sp.legW * S * 1.6), pal.body, model);
		joint(n, torso, upper, new CFrame(hx, hipY + yOff, hz), new CFrame(0, upperLen * 0.42, 0), phase, 0.55);
		const lowerLen = legLen * 0.5;
		const lower = blob(n + "Low", new Vector3(sp.legW * S * 0.8, lowerLen, sp.legW * S * 0.85), pal.belly, model);
		stick(lower, upper, new CFrame(0, -upperLen * 0.42 - lowerLen * 0.42, 0));
		if (pal.marks === "stripes") stripes(lower, 4, pal.markColor!, model, "Y");
		const foot = blob(n + "Foot", new Vector3(sp.legW * S * (hoofed ? 0.85 : 1.15), sp.legW * S * 0.6, sp.legW * S * (hoofed ? 0.9 : 1.4)), hoofed ? pal.dark : pal.body, model);
		stick(foot, lower, new CFrame(0, -lowerLen * 0.48, hoofed ? 0 : -sp.legW * S * 0.2));
	}

	// neck and head
	const neck = blob("Neck", new Vector3(sp.neckW * S, sp.neckW * S * 1.15, sp.neckLen * S), species === "impala" ? pal.body : pal.body, model);
	const neckBase = new CFrame(0, bh * 0.18, -len * 0.4).mul(CFrame.Angles(sp.neckUp, 0, 0));
	joint("Neck", torso, neck, neckBase, new CFrame(0, 0, sp.neckLen * S * 0.45), 0, 0.12);
	const head = blob("Head", new Vector3(sp.headW * S, sp.headH * S, sp.headL * S * 0.6), pal.face ?? pal.body, model);
	stick(head, neck, new CFrame(0, sp.neckW * S * 0.1, -sp.neckLen * S * 0.5).mul(CFrame.Angles(-sp.neckUp - 0.15, 0, 0)).mul(new CFrame(0, 0, -sp.headL * S * 0.2)));
	const muzzle = blob("Muzzle", new Vector3(sp.headW * S * 0.7, sp.headH * S * 0.75, sp.headL * S * 0.6), species === "zebra" || species === "lion" ? pal.dark.Lerp(pal.body, 0.5) : pal.face ?? pal.body, model);
	stick(muzzle, head, new CFrame(0, -sp.headH * S * 0.12, -sp.headL * S * 0.38));
	const nose = blob("Nose", new Vector3(sp.headW * S * 0.35, sp.headH * S * 0.3, sp.headL * S * 0.15), pal.dark, model, Enum.Material.SmoothPlastic);
	stick(nose, muzzle, new CFrame(0, sp.headH * S * 0.12, -sp.headL * S * 0.3));
	for (const sx of [-1, 1]) {
		const eye = blob("Eye", new Vector3(0.05 * S, 0.05 * S, 0.05 * S), rgb(20, 16, 12), model, Enum.Material.Glass);
		stick(eye, head, new CFrame(sx * sp.headW * S * 0.42, sp.headH * S * 0.18, -sp.headL * S * 0.12));
		const ear = blob("Ear", new Vector3(sp.earSize * S * (species === "hyena" ? 1.1 : 0.8), sp.earSize * S * (species === "zebra" || species === "impala" ? 2.2 : 1.3), sp.earSize * S * 0.4), pal.body, model);
		stick(ear, head, new CFrame(sx * sp.headW * S * 0.32, sp.headH * S * 0.5, sp.headL * S * 0.12).mul(CFrame.Angles(0, 0, -sx * 0.35)));
	}
	if (pal.mane && species === "lion") {
		const mane = blob("Mane", new Vector3(sp.headW * S * 2.1, sp.headH * S * 2.4, sp.neckLen * S * 1.6), pal.mane, model);
		stick(mane, neck, new CFrame(0, sp.neckW * S * 0.1, -sp.neckLen * S * 0.1));
	}
	if (species === "zebra" || species === "warthog" || species === "hyena") {
		// upright mane along the neck (warthogs and hyenas have a crest of long hair too)
		const crest = blob("Crest", new Vector3(sp.neckW * S * 0.25, sp.neckW * S * 0.8, sp.neckLen * S * 1.05), species === "zebra" ? pal.dark : pal.mane ?? pal.dark, model);
		stick(crest, neck, new CFrame(0, sp.neckW * S * 0.5, 0));
	}
	if (species === "zebra") stripes(neck, 6, pal.markColor ?? pal.dark, model, "Z");
	if (species === "impala") {
		// lyre-shaped horns (males)
		for (const sx of [-1, 1]) {
			const horn = blob("Horn", new Vector3(0.04 * S, 0.5 * S, 0.04 * S), rgb(40, 32, 26), model, Enum.Material.SmoothPlastic);
			stick(horn, head, new CFrame(sx * sp.headW * S * 0.2, sp.headH * S * 1.2, sp.headL * S * 0.15).mul(CFrame.Angles(0.35, 0, sx * 0.25)));
		}
	}
	if (species === "warthog") {
		for (const sx of [-1, 1]) {
			const tusk = blob("Tusk", new Vector3(0.04 * S, 0.04 * S, 0.22 * S), rgb(236, 226, 200), model, Enum.Material.SmoothPlastic);
			stick(tusk, muzzle, new CFrame(sx * sp.headW * S * 0.32, sp.headH * S * 0.05, -sp.headL * S * 0.1).mul(CFrame.Angles(0.7, sx * 0.4, 0)));
			const wart = blob("Wart", new Vector3(0.05 * S, 0.05 * S, 0.08 * S), pal.body, model);
			stick(wart, head, new CFrame(sx * sp.headW * S * 0.5, -sp.headH * S * 0.05, -sp.headL * S * 0.1));
		}
	}

	// tail (lion, zebra and hyena tails end in a dark tuft)
	const tail = blob("Tail", new Vector3(0.05 * S, sp.tailLen * S, 0.05 * S), pal.body, model);
	joint("Tail", torso, tail, new CFrame(0, bh * 0.25, len * 0.47).mul(CFrame.Angles(-0.45, 0, 0)), new CFrame(0, sp.tailLen * S * 0.48, 0), 0, 0.25);
	if (species === "lion" || species === "zebra" || species === "hyena" || species === "warthog") {
		const tuft = blob("Tuft", new Vector3(0.1 * S, 0.18 * S, 0.1 * S), pal.dark, model);
		stick(tuft, tail, new CFrame(0, -sp.tailLen * S * 0.5, 0));
	}

	const humanoid = new Instance("Humanoid");
	// R15 makes the Humanoid hold the root HipHeight above the ground (R6 would assume 2-stud legs)
	humanoid.RigType = Enum.HumanoidRigType.R15;
	humanoid.HipHeight = cy - bh / 2;
	humanoid.RequiresNeck = false;
	humanoid.BreakJointsOnDeath = false;
	humanoid.UseJumpPower = true;
	humanoid.JumpPower = 0;
	humanoid.MaxSlopeAngle = 70;
	humanoid.AutomaticScalingEnabled = false;
	humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff;
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.Viewer;
	humanoid.NameDisplayDistance = 60;
	humanoid.SetStateEnabled(Enum.HumanoidStateType.Climbing, false);
	humanoid.SetStateEnabled(Enum.HumanoidStateType.Ragdoll, false);
	humanoid.SetStateEnabled(Enum.HumanoidStateType.FallingDown, false);
	humanoid.Parent = model;
	new Instance("Animator").Parent = humanoid;

	model.PrimaryPart = root;
	model.SetAttribute(A.species, species);
	model.SetAttribute(A.coat, coat);
	model.SetAttribute(A.alive, true);
	model.SetAttribute(A.pose, "");
	return { model, root, humanoid, head };
}
