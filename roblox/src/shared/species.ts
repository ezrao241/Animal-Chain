// The six savanna species, ported from the web game's lib/game.ts ANIMALS. Speeds, sprint times and prey lists are the
// same game numbers; their real-world sources are in docs/wildlife-sources.md ("Speeds"). Facts come from
// lib/species-facts.ts. Anything marked "game rule" is a gameplay simplification, not a claim about real animals.

export type Species = "lion" | "leopard" | "hyena" | "zebra" | "impala" | "warthog";
export const SPECIES: Species[] = ["zebra", "impala", "warthog", "hyena", "leopard", "lion"];

/** 1 metre in studs (Roblox convention: a 5.6-stud avatar is about 1.6 m) */
export const STUDS = 3.5;

export type Fact = { text: string; source: string };

export interface SpeciesInfo {
	name: string;
	latin: string;
	predator: boolean;
	/** game top speeds in m/s: run is the steady pace, sprint the flat-out pace (docs/wildlife-sources.md) */
	run: number;
	sprint: number;
	/** seconds of flat-out sprint before the animal is spent, and seconds to recover fully (game rule) */
	sprintTime: number;
	recover: number;
	/** what this animal can catch (game rule: prey-size matchups) */
	prey: Species[];
	/** what it eats besides prey */
	foods: ("grass" | "browse" | "roots" | "carrion")[];
	ability: string;
	abilityText: string;
	cooldown: number;
	/** seconds a predator spends feeding on a kill (game rule from the web game) */
	feed: number;
	/** hunger lost per second (game rule: carnivores drain slower than grazers) */
	hungerRate: number;
	role: string;
	tip: string;
	facts: Fact[];
	/** Pawprints to unlock for good (0 = open from the start) */
	price: number;
}

const WILSON = "Wilson et al. 2018, Nature";
const MPALA = "Mpala Live field guide";
const AWF = "African Wildlife Foundation";

export const ANIMALS: Record<Species, SpeciesInfo> = {
	lion: {
		name: "Lion",
		latin: "Panthera leo",
		predator: true,
		run: 8,
		sprint: 22,
		sprintTime: 9,
		recover: 30,
		prey: ["zebra", "impala", "warthog"],
		foods: ["carrion"],
		ability: "Charge",
		abilityText: "A short burst past your sprint speed. Close the last 30 m before prey bolts.",
		cooldown: 9,
		feed: 5,
		hungerRate: 0.35,
		role: "Ambush hunter",
		tip: "Creep close (hold C), then Charge. A zebra's hind legs can stun you.",
		facts: [
			{ text: "Lions stalk close in cover and seldom charge from more than about 30 m away; they cannot hold top speed past roughly 100 to 200 m.", source: "LionAlert" },
			{ text: "Collared wild lions were recorded at up to 74 km/h, and had more acceleration and braking than the zebra they hunt.", source: WILSON },
		],
		price: 1500,
	},
	leopard: {
		name: "Leopard",
		latin: "Panthera pardus",
		predator: true,
		run: 8,
		sprint: 16.5,
		sprintTime: 10,
		recover: 25,
		prey: ["impala", "warthog"],
		foods: ["carrion"],
		ability: "Stalk",
		abilityText: "For 4 s prey notices you at a third of the usual distance.",
		cooldown: 9,
		feed: 7,
		hungerRate: 0.4,
		role: "Stalker",
		tip: "Stalk, creep, and strike from a few metres. You can't outrun an impala.",
		facts: [
			{ text: "Leopards are solitary, stalk-and-ambush hunters that take mostly medium-sized prey such as impala.", source: AWF },
			{ text: "Leopards often haul kills into trees, out of reach of lions and hyenas.", source: AWF },
		],
		price: 900,
	},
	hyena: {
		name: "Spotted hyena",
		latin: "Crocuta crocuta",
		predator: true,
		run: 6.5,
		sprint: 17,
		sprintTime: 45,
		recover: 12,
		prey: ["impala", "warthog", "zebra"],
		foods: ["carrion"],
		ability: "Tireless",
		abilityText: "Refills your stamina and keeps it full for 6 s. Run prey down.",
		cooldown: 12,
		feed: 6,
		hungerRate: 0.45,
		role: "Endurance chaser and scavenger",
		tip: "A zebra needs the clan: two more hyenas within 30 m. Carcasses are free food.",
		facts: [
			{ text: "Spotted hyenas hunt most of their own food, often running prey down over several kilometres, as well as scavenging.", source: "Kruuk 1972, The Spotted Hyena" },
			{ text: "Hyenas that follow circling vultures find carcasses nearly twice as fast.", source: "Kane et al. 2017" },
		],
		price: 400,
	},
	zebra: {
		name: "Plains zebra",
		latin: "Equus quagga",
		predator: false,
		run: 7,
		sprint: 18,
		sprintTime: 30,
		recover: 15,
		prey: [],
		foods: ["grass"],
		ability: "Kick",
		abilityText: "Stuns any predator right behind you for 2.5 s and knocks it back.",
		cooldown: 8,
		feed: 0,
		hungerRate: 0.6,
		role: "Herd runner with a kick",
		tip: "Stay with the herd near water. Kick what's on your tail.",
		facts: [
			{ text: "Plains zebras defend themselves with hind-leg kicks that can injure lions and hyenas (mostly field reports and video).", source: "Latest Sightings" },
			{ text: "Collared zebras reached about 50 km/h in everyday running; popular figures give 55 to 65 km/h.", source: WILSON },
		],
		price: 0,
	},
	impala: {
		name: "Impala",
		latin: "Aepyceros melampus",
		predator: false,
		run: 7.8,
		sprint: 16.2,
		sprintTime: 18,
		recover: 14,
		prey: [],
		foods: ["grass", "browse"],
		ability: "Leap",
		abilityText: "A 10 m bound. Nothing can catch you while you're in the air.",
		cooldown: 6,
		feed: 0,
		hungerRate: 0.6,
		role: "Agile sprinter",
		tip: "Leap at the last moment. Browse acacias as well as grass.",
		facts: [
			{ text: "Collared impala ran at up to 64 km/h; they escape mostly by jinking turns and leaps of around 10 m.", source: WILSON },
			{ text: "An impala that spots a predator snorts an alarm; surprised at close range, the herd scatters in many directions.", source: MPALA },
		],
		price: 0,
	},
	warthog: {
		name: "Warthog",
		latin: "Phacochoerus africanus",
		predator: false,
		run: 5.5,
		sprint: 13,
		sprintTime: 14,
		recover: 14,
		prey: [],
		foods: ["grass", "roots"],
		ability: "Burrow",
		abilityText: "Near a burrow: back in, tusks first, and nothing can reach you for 5 s.",
		cooldown: 9,
		feed: 0,
		hungerRate: 0.6,
		role: "Burrow escape artist",
		tip: "Never stray far from a burrow. Dig up roots beside them (E).",
		facts: [
			{ text: "Warthogs back into burrows, often old aardvark holes, so a predator meets their tusks first.", source: "SANParks" },
			{ text: "Burrows are not foolproof: lions sometimes dig warthogs out.", source: "Latest Sightings" },
		],
		price: 0,
	},
};

/** Hyenas take a zebra only as a clan: this many hyenas (the hunter included) within CLAN_RANGE m (game rule after
 *  Kruuk 1972, who saw zebra hunts by groups) */
export const CLAN_SIZE = 3;
export const CLAN_RANGE = 30;

export const canEat = (hunter: Species, prey: Species) => ANIMALS[hunter].prey.includes(prey);
export const threatsTo = (prey: Species) => SPECIES.filter((s) => ANIMALS[s].prey.includes(prey));
