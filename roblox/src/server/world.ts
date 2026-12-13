// The savanna, generated when the server starts: smooth terrain with rolling ground, watering holes, granite kopjes,
// flat-topped acacias, thickets, warthog burrows and patches of fresh green grass. Same habitat set as the web game
// (lib/game.ts layout), laid out on a 400 x 280 m map. Nothing here needs uploaded assets.
import { Lighting, Workspace } from "@rbxts/services";
import { STUDS } from "shared/species";

export const HALF_X = 200 * STUDS; // 700 studs
export const HALF_Z = 140 * STUDS; // 490 studs
const VOXEL = 4;
export const WATER_LEVEL = 0;

export interface Water {
	pos: Vector3;
	radius: number;
}
export interface Spot {
	pos: Vector3;
	radius: number;
}
export interface Patch {
	pos: Vector3;
	readyAt: number;
	part: BasePart;
}

export const world = {
	waters: [] as Water[],
	kopjes: [] as Spot[],
	trees: [] as Spot[],
	thickets: [] as Spot[],
	burrows: [] as Spot[],
	patches: [] as Patch[],
	folder: undefined as Folder | undefined,
};

// watering holes and kopjes are placed by hand so herds, hyena dens and open plains each have room
const WATERS: [number, number, number][] = [
	[-330, -120, 46],
	[190, 170, 56],
	[470, -260, 36],
];
const KOPJES: [number, number, number][] = [
	[-520, 260, 50],
	[20, -330, 44],
	[540, 160, 40],
	[-130, 320, 34],
];

const smooth = (t: number) => {
	const x = math.clamp(t, 0, 1);
	return x * x * (3 - 2 * x);
};

/** ground height (studs) at x, z: gentle swells, basins at the watering holes and a raised rim at the map edge */
export function groundAt(x: number, z: number) {
	let h = 7 + 9 * math.noise(x / 420, z / 420, 0.37) + 3 * math.noise(x / 110, z / 110, 4.1) + 0.8 * math.noise(x / 30, z / 30, 9.3);
	for (const [wx, wz, r] of WATERS) {
		const d = math.sqrt((x - wx) ** 2 + (z - wz) ** 2);
		const k = 1 - smooth((d - r * 0.55) / (r * 0.9));
		h = h * (1 - k) + -7 * k;
	}
	const edge = math.max(math.abs(x) / HALF_X, math.abs(z) / HALF_Z);
	h += smooth((edge - 0.9) / 0.1) * 40;
	return h;
}

function part(props: { size: Vector3; cf: CFrame; color: Color3; material: Enum.Material; collide: boolean; sphere?: boolean; cylinder?: boolean }, parent: Instance) {
	const p = new Instance("Part");
	p.Anchored = true;
	p.Size = props.size;
	p.CFrame = props.cf;
	p.Color = props.color;
	p.Material = props.material;
	p.CanCollide = props.collide;
	p.CanTouch = false;
	p.TopSurface = Enum.SurfaceType.Smooth;
	p.BottomSurface = Enum.SurfaceType.Smooth;
	if (props.cylinder) p.Shape = Enum.PartType.Cylinder;
	if (props.sphere) {
		const m = new Instance("SpecialMesh");
		m.MeshType = Enum.MeshType.Sphere;
		m.Parent = p;
	}
	p.Parent = parent;
	return p;
}

function writeTerrain() {
	const terrain = Workspace.Terrain;
	terrain.Clear();
	terrain.SetMaterialColor(Enum.Material.Grass, Color3.fromRGB(190, 164, 92));
	terrain.SetMaterialColor(Enum.Material.Ground, Color3.fromRGB(156, 122, 84));
	terrain.SetMaterialColor(Enum.Material.Sand, Color3.fromRGB(206, 182, 136));
	terrain.SetMaterialColor(Enum.Material.Mud, Color3.fromRGB(96, 78, 58));
	terrain.SetMaterialColor(Enum.Material.Rock, Color3.fromRGB(150, 136, 122));
	terrain.SetMaterialColor(Enum.Material.LeafyGrass, Color3.fromRGB(150, 150, 70));
	terrain.WaterColor = Color3.fromRGB(70, 92, 70);
	terrain.WaterTransparency = 0.55;
	terrain.WaterWaveSize = 0.05;
	terrain.WaterReflectance = 0.4;
	// animated grass blades on Grass terrain (also settable in Studio: Terrain > Decoration)
	pcall(() => ((terrain as unknown as { Decoration: boolean }).Decoration = true));

	const yMin = -12,
		yMax = 60;
	const layers = (yMax - yMin) / VOXEL;
	const CHUNK = 64;
	// WriteVoxels regions must sit on the 4-stud voxel grid
	const x0 = math.floor((-HALF_X - 40) / VOXEL) * VOXEL,
		z0 = math.floor((-HALF_Z - 40) / VOXEL) * VOXEL;
	const nx = math.ceil((HALF_X * 2 + 80) / VOXEL),
		nz = math.ceil((HALF_Z * 2 + 80) / VOXEL);
	for (let cx = 0; cx < nx; cx += CHUNK) {
		for (let cz = 0; cz < nz; cz += CHUNK) {
			const sx = math.min(CHUNK, nx - cx),
				sz = math.min(CHUNK, nz - cz);
			const mats: Enum.Material[][][] = [];
			const occ: number[][][] = [];
			for (let i = 0; i < sx; i++) {
				const mi: Enum.Material[][] = [];
				const oi: number[][] = [];
				for (let j = 0; j < layers; j++) {
					mi.push([]);
					oi.push([]);
				}
				const x = x0 + (cx + i) * VOXEL + VOXEL / 2;
				for (let k = 0; k < sz; k++) {
					const z = z0 + (cz + k) * VOXEL + VOXEL / 2;
					const h = groundAt(x, z);
					const dry = math.noise(x / 60, z / 60, 2.2);
					let surface: Enum.Material = dry > 0.28 ? Enum.Material.Ground : dry < -0.35 ? Enum.Material.LeafyGrass : Enum.Material.Grass;
					if (h < 2.5) surface = Enum.Material.Sand;
					if (h < -1) surface = Enum.Material.Mud;
					if (h > 30) surface = Enum.Material.Rock;
					for (let j = 0; j < layers; j++) {
						const y = yMin + j * VOXEL;
						const fill = math.clamp((h - y) / VOXEL, 0, 1);
						if (fill > 0) {
							mi[j].push(h - y > VOXEL * 2 ? Enum.Material.Ground : surface);
							oi[j].push(fill);
						} else if (y + VOXEL <= WATER_LEVEL + 0.01 && h < WATER_LEVEL) {
							mi[j].push(Enum.Material.Water);
							oi[j].push(1);
						} else {
							mi[j].push(Enum.Material.Air);
							oi[j].push(0);
						}
					}
				}
				mats.push(mi);
				occ.push(oi);
			}
			const lo = new Vector3(x0 + cx * VOXEL, yMin, z0 + cz * VOXEL);
			const region = new Region3(lo, lo.add(new Vector3(sx * VOXEL, layers * VOXEL, sz * VOXEL)));
			terrain.WriteVoxels(region, VOXEL, mats, occ);
			task.wait();
		}
	}
	for (const [x, z, r] of KOPJES) {
		const rng = new Random(x * 7 + z);
		const base = groundAt(x, z);
		// a kopje: a heap of weathered granite boulders
		for (let i = 0; i < 9; i++) {
			const a = rng.NextNumber(0, math.pi * 2),
				d = rng.NextNumber(0, r * 0.6);
			const rr = rng.NextNumber(r * 0.22, r * 0.42) * (1 - d / r / 1.5);
			terrain.FillBall(new Vector3(x + math.cos(a) * d, base + rr * 0.5 + (i === 0 ? r * 0.15 : 0), z + math.sin(a) * d), rr, Enum.Material.Rock);
		}
		world.kopjes.push({ pos: new Vector3(x, base, z), radius: r });
	}
	for (const [x, z, r] of WATERS) world.waters.push({ pos: new Vector3(x, WATER_LEVEL, z), radius: r * 0.75 });
}

const bark = Color3.fromRGB(88, 70, 56);
function acacia(x: number, z: number, rng: Random, parent: Instance) {
	const g = groundAt(x, z);
	const h = rng.NextNumber(11, 17);
	const lean = rng.NextNumber(-0.12, 0.12);
	const trunkTop = new Vector3(x + lean * h, g + h, z);
	const trunk = part({ size: new Vector3(h + 1, 1.3, 1.3), cf: CFrame.lookAt(new Vector3(x, g - 0.5, z).add(trunkTop).div(2), trunkTop).mul(CFrame.Angles(0, math.pi / 2, 0)), color: bark, material: Enum.Material.Wood, collide: true, cylinder: true }, parent);
	trunk.Name = "AcaciaTrunk";
	const spread = rng.NextNumber(16, 26);
	const leaf = Color3.fromRGB(98 + rng.NextInteger(-10, 10), 112 + rng.NextInteger(-10, 10), 54);
	// two or three forks reaching up and out to an umbrella of foliage pads
	const forks = rng.NextInteger(2, 3);
	for (let i = 0; i < forks; i++) {
		const a = (i / forks) * math.pi * 2 + rng.NextNumber(-0.4, 0.4);
		const tip = trunkTop.add(new Vector3(math.cos(a) * spread * 0.3, rng.NextNumber(2.5, 4), math.sin(a) * spread * 0.3));
		const l = tip.sub(trunkTop).Magnitude;
		part({ size: new Vector3(l + 0.6, 0.7, 0.7), cf: CFrame.lookAt(trunkTop.add(tip).div(2), tip).mul(CFrame.Angles(0, math.pi / 2, 0)), color: bark, material: Enum.Material.Wood, collide: false, cylinder: true }, parent);
	}
	const top = trunkTop.Y + 3.5;
	for (let i = 0; i < 6; i++) {
		const a = rng.NextNumber(0, math.pi * 2),
			d = i === 0 ? 0 : rng.NextNumber(spread * 0.2, spread * 0.42);
		const w = rng.NextNumber(spread * 0.45, spread * 0.65);
		part({ size: new Vector3(w, rng.NextNumber(2.4, 3.6), w * rng.NextNumber(0.75, 1)), cf: new CFrame(trunkTop.X + math.cos(a) * d, top + rng.NextNumber(-0.6, 0.8), z + math.sin(a) * d).mul(CFrame.Angles(0, rng.NextNumber(0, 3), 0)), color: leaf.Lerp(Color3.fromRGB(70, 84, 40), rng.NextNumber(0, 0.5)), material: Enum.Material.LeafyGrass, collide: false, sphere: true }, parent);
	}
	world.trees.push({ pos: new Vector3(x, g, z), radius: spread / 2 });
}

function thicket(x: number, z: number, rng: Random, parent: Instance) {
	const g = groundAt(x, z);
	for (let i = 0; i < 7; i++) {
		const a = rng.NextNumber(0, math.pi * 2),
			d = rng.NextNumber(0, 9);
		const s = rng.NextNumber(6, 11);
		part({ size: new Vector3(s, s * 0.6, s * 0.9), cf: new CFrame(x + math.cos(a) * d, g + s * 0.2, z + math.sin(a) * d), color: Color3.fromRGB(84 + rng.NextInteger(-8, 8), 96, 50), material: Enum.Material.LeafyGrass, collide: false, sphere: true }, parent);
	}
	world.thickets.push({ pos: new Vector3(x, g, z), radius: 12 });
}

function burrow(x: number, z: number, parent: Instance) {
	const g = groundAt(x, z);
	part({ size: new Vector3(9, 2.2, 7), cf: new CFrame(x, g + 0.2, z), color: Color3.fromRGB(150, 118, 82), material: Enum.Material.Ground, collide: false, sphere: true }, parent);
	part({ size: new Vector3(3.6, 2, 3), cf: new CFrame(x, g + 0.6, z - 2.2), color: Color3.fromRGB(26, 20, 16), material: Enum.Material.SmoothPlastic, collide: false, sphere: true }, parent);
	world.burrows.push({ pos: new Vector3(x, g, z), radius: 5 });
}

export const PATCH_REGROW = 45;
function patch(x: number, z: number, rng: Random, parent: Instance) {
	const g = groundAt(x, z);
	const tufts = new Instance("Model");
	tufts.Name = "FreshGrass";
	let first: BasePart | undefined;
	for (let i = 0; i < 9; i++) {
		const a = rng.NextNumber(0, math.pi * 2),
			d = rng.NextNumber(0, 4);
		const p = part({ size: new Vector3(1.6, rng.NextNumber(2, 3.4), 1.6), cf: new CFrame(x + math.cos(a) * d, g + 0.7, z + math.sin(a) * d), color: Color3.fromRGB(110, 160, 60), material: Enum.Material.Grass, collide: false, sphere: true }, tufts);
		first = first ?? p;
	}
	tufts.Parent = parent;
	world.patches.push({ pos: new Vector3(x, g, z), readyAt: 0, part: first! });
}

const far = (x: number, z: number, list: { pos: Vector3; radius: number }[], gap: number) =>
	list.every((s) => math.sqrt((s.pos.X - x) ** 2 + (s.pos.Z - z) ** 2) > s.radius + gap);

function lighting() {
	Lighting.ClockTime = 9.5;
	Lighting.GeographicLatitude = -2.3; // the Serengeti, as in the web game's sun path
	Lighting.Brightness = 3;
	Lighting.EnvironmentDiffuseScale = 1;
	Lighting.EnvironmentSpecularScale = 0.6;
	Lighting.OutdoorAmbient = Color3.fromRGB(140, 128, 112);
	Lighting.Ambient = Color3.fromRGB(70, 62, 54);
	Lighting.GlobalShadows = true;
	Lighting.ShadowSoftness = 0.25;
	const atm = new Instance("Atmosphere");
	atm.Density = 0.32;
	atm.Offset = 0.15;
	atm.Color = Color3.fromRGB(224, 206, 170);
	atm.Decay = Color3.fromRGB(170, 140, 100);
	atm.Glare = 0.4;
	atm.Haze = 1.6;
	atm.Parent = Lighting;
	const cc = new Instance("ColorCorrectionEffect");
	cc.Saturation = 0.08;
	cc.Contrast = 0.06;
	cc.TintColor = Color3.fromRGB(255, 246, 232);
	cc.Parent = Lighting;
	const bloom = new Instance("BloomEffect");
	bloom.Intensity = 0.35;
	bloom.Size = 30;
	bloom.Threshold = 1.6;
	bloom.Parent = Lighting;
	const rays = new Instance("SunRaysEffect");
	rays.Intensity = 0.06;
	rays.Parent = Lighting;
	const clouds = new Instance("Clouds");
	clouds.Cover = 0.35;
	clouds.Density = 0.6;
	clouds.Parent = Workspace.Terrain;
}

function walls(parent: Instance) {
	for (const [x, z, sx, sz] of [
		[HALF_X, 0, 4, HALF_Z * 2],
		[-HALF_X, 0, 4, HALF_Z * 2],
		[0, HALF_Z, HALF_X * 2, 4],
		[0, -HALF_Z, HALF_X * 2, 4],
	] as const) {
		const w = part({ size: new Vector3(sx, 200, sz), cf: new CFrame(x, 60, z), color: new Color3(), material: Enum.Material.SmoothPlastic, collide: true }, parent);
		w.Transparency = 1;
		w.Name = "Edge";
	}
}

export function buildWorld() {
	const folder = new Instance("Folder");
	folder.Name = "Savanna";
	folder.Parent = Workspace;
	world.folder = folder;
	lighting();
	writeTerrain();
	const rng = new Random(417);
	const inside = () => [rng.NextNumber(-HALF_X * 0.9, HALF_X * 0.9), rng.NextNumber(-HALF_Z * 0.9, HALF_Z * 0.9)] as const;
	let tries = 0;
	while (world.trees.size() < 70 && tries++ < 2000) {
		const [x, z] = inside();
		if (far(x, z, world.waters, 22) && far(x, z, world.kopjes, 14) && far(x, z, world.trees, 18)) acacia(x, z, rng, folder);
	}
	tries = 0;
	while (world.thickets.size() < 14 && tries++ < 2000) {
		const [x, z] = inside();
		if (far(x, z, world.waters, 30) && far(x, z, world.kopjes, 10) && far(x, z, world.trees, 6) && far(x, z, world.thickets, 60)) thicket(x, z, rng, folder);
	}
	tries = 0;
	while (world.burrows.size() < 12 && tries++ < 2000) {
		const [x, z] = inside();
		if (far(x, z, world.waters, 40) && far(x, z, world.kopjes, 10) && far(x, z, world.trees, 8) && far(x, z, world.burrows, 70)) burrow(x, z, folder);
	}
	tries = 0;
	// fresh grass grows best near water: most patches lie within 160 studs of a watering hole
	while (world.patches.size() < 46 && tries++ < 4000) {
		const [x, z] = inside();
		const nearWater = world.waters.some((w) => w.pos.sub(new Vector3(x, 0, z)).Magnitude < w.radius + 160);
		const list = world.patches.map((p) => ({ pos: p.pos, radius: 4 }));
		if ((nearWater || rng.NextNumber() < 0.25) && far(x, z, world.waters, 10) && far(x, z, world.kopjes, 6) && far(x, z, list, 30)) patch(x, z, rng, folder);
	}
	walls(folder);
}

/** show or hide a grass patch's tufts as it is grazed and regrows */
export function setPatchVisible(p: Patch, visible: boolean) {
	const m = p.part.Parent;
	if (!m) return;
	for (const c of m.GetChildren()) if (c.IsA("BasePart")) c.Transparency = visible ? 0 : 1;
}

/** a random ground point near a spot, at least `min` studs from its centre */
export function near(s: { pos: Vector3; radius: number }, min: number, max: number, rng = new Random()) {
	const a = rng.NextNumber(0, math.pi * 2),
		d = s.radius + rng.NextNumber(min, max);
	const x = math.clamp(s.pos.X + math.cos(a) * d, -HALF_X + 20, HALF_X - 20),
		z = math.clamp(s.pos.Z + math.sin(a) * d, -HALF_Z + 20, HALF_Z - 20);
	return new Vector3(x, math.max(groundAt(x, z), WATER_LEVEL), z);
}
