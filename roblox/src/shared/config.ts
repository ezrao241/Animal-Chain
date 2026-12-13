// Settings you are expected to change. After you create the gamepasses on your Roblox account (Creator Dashboard ->
// your experience -> Monetization -> Passes), paste each pass's ID number here and rebuild (see roblox/README.md).

export type PassId = "safari" | "double" | "swift" | "lungs" | "senses" | "secondWind";

export const GAMEPASS_IDS: Record<PassId, number> = {
	safari: 0,
	double: 0,
	swift: 0,
	lungs: 0,
	senses: 0,
	secondWind: 0,
};

/** In Roblox Studio play-tests, treat every pass whose ID is still 0 as owned, so each perk can be tried before the
 *  passes exist. Never applies on live servers. */
export const STUDIO_OWNS_UNSET_PASSES = true;

/** Round length in seconds and the break between rounds. */
export const ROUND_SECONDS = 300;
export const INTERMISSION_SECONDS = 15;

/** Computer-controlled wildlife kept on the map (topped back up after deaths). Game rule: a predator-heavy mix so a
 *  round has action; a real savanna has far more grazers per predator. */
export const WILDLIFE: Record<"zebra" | "impala" | "warthog" | "lion" | "leopard" | "hyena", number> = {
	zebra: 9,
	impala: 10,
	warthog: 5,
	lion: 3,
	leopard: 1,
	hyena: 4,
};

/** Bump to start every player's saved progress again (changes the DataStore name). */
export const DATA_VERSION = 1;
