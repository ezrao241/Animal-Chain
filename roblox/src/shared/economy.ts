// The core loop in numbers: what each action pays, the survival streak, species levels and what gamepasses change.
// Pure functions only (no Roblox services), so tests/economy.test.mjs can check them in Node.
import type { PassId } from "./config";
import { ANIMALS, type Species } from "./species";

export type RewardKind = "graze" | "browse" | "roots" | "drink" | "hunt" | "scavenge" | "escape" | "kick" | "minute" | "survivor";

/** base Pawprints per action, before the streak and Double Pawprints */
export const BASE_REWARD: Record<RewardKind, number> = {
	graze: 3,
	browse: 3,
	roots: 4,
	drink: 2,
	hunt: 10,
	scavenge: 4,
	escape: 6,
	kick: 5,
	minute: 8,
	survivor: 25,
};

/** a hunt pays more for bigger, harder prey */
export const HUNT_BONUS: Partial<Record<Species, number>> = { zebra: 8, impala: 3, warthog: 2 };

/** Survival streak: x1 at birth, +0.25 for each full minute alive, up to x3 (after 8 minutes). Lost on death. */
export const STREAK_STEP = 0.25;
export const STREAK_MAX = 3;
export function streak(aliveSeconds: number) {
	return math.min(STREAK_MAX, 1 + math.floor(math.max(0, aliveSeconds) / 60) * STREAK_STEP);
}

export interface Bonuses {
	/** owned gamepasses */
	passes: Partial<Record<PassId, boolean>>;
	/** level of the species being played (1..MAX_LEVEL) */
	level: number;
}

/** Pawprints paid for an action: base (+ prey bonus) x streak x Double Pawprints, rounded. Species XP is the same sum
 *  without the Double Pawprints pass, so paying never skips levels. */
export function payout(kind: RewardKind, aliveSeconds: number, b: Bonuses, prey?: Species) {
	const base = BASE_REWARD[kind] + (kind === "hunt" && prey !== undefined ? HUNT_BONUS[prey] ?? 0 : 0);
	const xp = math.floor(base * streak(aliveSeconds) + 0.5);
	const coins = b.passes.double ? xp * 2 : xp;
	return { coins, xp };
}

// ---------------------------------------------------------------- species levels (free progression)
export const MAX_LEVEL = 10;
/** XP needed to reach a level: 50 * (level-1)^2, so L2 = 50, L5 = 800, L10 = 4050 */
export const xpFor = (level: number) => 50 * (level - 1) * (level - 1);
export function levelOf(xp: number) {
	let l = 1;
	while (l < MAX_LEVEL && xp >= xpFor(l + 1)) l++;
	return l;
}

// ---------------------------------------------------------------- what levels and passes change
export const PASS_SIZE = { swift: 0.08, lungs: 0.4, lungsRecover: 0.25, sensesRange: 60, freeSensesRange: 18 };
/** per level above 1: +1 % speed, +3 % sprint time, -3 % ability cooldown (game rule) */
export const LEVEL_SPEED = 0.01;
export const LEVEL_STAMINA = 0.03;
export const LEVEL_COOLDOWN = 0.03;

export function stats(species: Species, b: Bonuses) {
	const a = ANIMALS[species];
	const lv = math.max(0, math.min(MAX_LEVEL, b.level) - 1);
	const speedMul = (1 + lv * LEVEL_SPEED) * (b.passes.swift ? 1 + PASS_SIZE.swift : 1);
	return {
		/** m/s */
		run: a.run * speedMul,
		sprint: a.sprint * speedMul,
		/** seconds of sprint from full, and seconds to refill from empty */
		sprintTime: a.sprintTime * (1 + lv * LEVEL_STAMINA) * (b.passes.lungs ? 1 + PASS_SIZE.lungs : 1),
		recover: a.recover / (b.passes.lungs ? 1 + PASS_SIZE.lungsRecover : 1),
		cooldown: a.cooldown * (1 - lv * LEVEL_COOLDOWN),
		/** metres within which animals that matter to you are outlined */
		senses: b.passes.senses ? PASS_SIZE.sensesRange : PASS_SIZE.freeSensesRange,
	};
}

/** species you may play: the free ones, the ones bought with Pawprints, or all six with the Safari Pass */
export function canPlay(species: Species, unlocked: Species[], passes: Partial<Record<PassId, boolean>>) {
	return passes.safari === true || ANIMALS[species].price === 0 || unlocked.includes(species);
}

/** natural coats open at these species levels (cosmetic; real colour variants, sources in docs/wildlife-sources.md) */
export const COAT_LEVELS = [1, 3, 6];
