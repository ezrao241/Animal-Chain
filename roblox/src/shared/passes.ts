// What each gamepass does, as shown in the shop. The rules themselves live in economy.ts (stats, payout, canPlay) and
// on the server (Second Wind). Prices are suggestions for the Creator Dashboard; Roblox sets the real price.
import type { PassId } from "./config";
import { PASS_SIZE } from "./economy";
import type { Species } from "./species";

export interface PassInfo {
	id: PassId;
	name: string;
	what: string;
	suggestedRobux: number;
	icon: string;
}

export const PASSES: PassInfo[] = [
	{ id: "safari", name: "Safari Pass", what: "Play all six animals right away, lion and leopard included.", suggestedRobux: 199, icon: "🦁" },
	{ id: "double", name: "Double Pawprints", what: "Every action pays twice the Pawprints.", suggestedRobux: 149, icon: "🐾" },
	{ id: "swift", name: "Swift", what: `+${PASS_SIZE.swift * 100}% run and sprint speed as every animal.`, suggestedRobux: 99, icon: "💨" },
	{ id: "lungs", name: "Iron Lungs", what: `Sprint ${PASS_SIZE.lungs * 100}% longer and get your breath back ${PASS_SIZE.lungsRecover * 100}% faster.`, suggestedRobux: 99, icon: "🫁" },
	{ id: "senses", name: "Keen Senses", what: `Predators that can take you and prey you can take are outlined through grass up to ${PASS_SIZE.sensesRange} m away (${PASS_SIZE.freeSensesRange} m without it).`, suggestedRobux: 149, icon: "👁" },
	{ id: "secondWind", name: "Second Wind", what: "Once per round, when you're caught you slip away instead: a fresh start as the same animal, streak kept.", suggestedRobux: 249, icon: "❤" },
];

/** Natural coat colours per species (cosmetic), opened at economy.COAT_LEVELS. Real variants; sources in
 *  docs/wildlife-sources.md "Badges and coat colours". */
export const COATS: Record<Species, string[]> = {
	lion: ["Tawny", "Black Mane", "Timbavati White"],
	leopard: ["Golden", "Strawberry", "Black Panther"],
	hyena: ["Spotted", "Clan Elder", "Sandstone"],
	zebra: ["Plains", "Southern Fade", "Polka-dot"],
	impala: ["Russet", "Black-faced"],
	warthog: ["Grey", "Red Earth", "Pale Clay"],
};
