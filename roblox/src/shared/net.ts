// Names shared by server and client: the remotes, the messages sent through them and the attributes on models.
import type { PassId } from "./config";
import type { Species } from "./species";

export const REMOTES_FOLDER = "AnimalChainRemotes";
/** client -> server */
export const ACT = "Act";
/** server -> client: Profile, Toast, Death, RoundOver */
export const PUSH = "Push";

export type ClientAction =
	| { kind: "spawn"; species: Species; coat: number }
	| { kind: "interact" }
	| { kind: "ability" }
	| { kind: "sprint"; on: boolean }
	| { kind: "crouch"; on: boolean }
	| { kind: "unlock"; species: Species }
	| { kind: "buyPass"; pass: PassId };

export interface ProfileView {
	pawprints: number;
	xp: Record<string, number>;
	unlocked: Species[];
	coat: Record<string, number>;
	passes: Partial<Record<PassId, boolean>>;
	best: { longestLife: number; hunts: number; escapes: number; rounds: number };
}

export type ServerPush =
	| { kind: "profile"; profile: ProfileView }
	| { kind: "toast"; text: string; good?: boolean }
	| { kind: "death"; cause: string; species: Species; seconds: number; earned: number; fact: string; source: string }
	| { kind: "roundOver"; ranking: { name: string; points: number; species: Species }[]; you: number }
	| { kind: "leap" }
	| { kind: "secondWind" };

/** model attributes */
export const A = {
	species: "Species",
	npc: "Npc",
	alive: "Alive",
	pose: "Pose", // "" | "eat" | "drink" | "feed" | "crouch" | "hide" | "stun"
	coat: "Coat",
	owner: "OwnerId",
	carcass: "Carcass",
	bites: "Bites",
} as const;

/** player attributes (shown in the HUD) */
export const P = {
	hunger: "Hunger",
	thirst: "Thirst",
	stamina: "Stamina",
	alive: "AliveSince",
	round: "RoundPoints",
	abilityReady: "AbilityReady",
	species: "Species",
	shield: "ShieldUntil",
	danger: "Danger",
} as const;

/** ReplicatedStorage attributes for the round clock */
export const R = { phase: "Phase", endsAt: "EndsAt", number: "RoundNumber" } as const;
