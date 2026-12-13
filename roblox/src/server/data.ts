// Saved progress per player (DataStore). Loads on join, saves every 60 s, on leaving and on shutdown. If DataStores
// are unavailable (a Studio test without "Enable Studio Access to API Services"), progress lives for the session only.
import { DataStoreService, Players, RunService } from "@rbxts/services";
import { DATA_VERSION } from "shared/config";
import type { Species } from "shared/species";

export interface Profile {
	pawprints: number;
	/** Pawprints ever earned (for leaderboards) */
	earned: number;
	/** species XP */
	xp: Record<string, number>;
	/** species bought with Pawprints */
	unlocked: Species[];
	/** chosen coat per species */
	coat: Record<string, number>;
	longestLife: number;
	hunts: number;
	escapes: number;
	rounds: number;
}

const blank = (): Profile => ({ pawprints: 0, earned: 0, xp: {}, unlocked: [], coat: {}, longestLife: 0, hunts: 0, escapes: 0, rounds: 0 });

let store: DataStore | undefined;
const [ok] = pcall(() => {
	store = DataStoreService.GetDataStore("AnimalChain_v" + DATA_VERSION);
});
if (!ok) store = undefined;

export const profiles = new Map<Player, Profile>();
const loaded = new Set<Player>();

export function load(player: Player) {
	const p = blank();
	profiles.set(player, p);
	if (!store) return p;
	for (let attempt = 0; attempt < (RunService.IsStudio() ? 1 : 3); attempt++) {
		const [good, data] = pcall(() => store!.GetAsync("u" + player.UserId));
		if (good) {
			if (typeIs(data, "table")) {
				const d = data as Partial<Profile>;
				p.pawprints = d.pawprints ?? 0;
				p.earned = d.earned ?? 0;
				p.xp = d.xp ?? {};
				p.unlocked = d.unlocked ?? [];
				p.coat = d.coat ?? {};
				p.longestLife = d.longestLife ?? 0;
				p.hunts = d.hunts ?? 0;
				p.escapes = d.escapes ?? 0;
				p.rounds = d.rounds ?? 0;
			}
			loaded.add(player);
			return p;
		}
		task.wait(1 + attempt);
	}
	warn("Animal Chain: could not load progress for " + player.Name + "; this session's progress won't be saved.");
	return p;
}

export function save(player: Player) {
	const p = profiles.get(player);
	// never overwrite good saved progress with a blank profile that failed to load
	if (!store || !p || !loaded.has(player)) return;
	pcall(() => store!.SetAsync("u" + player.UserId, p, [player.UserId]));
}

export function startAutosave() {
	task.spawn(() => {
		for (;;) {
			task.wait(60);
			for (const pl of Players.GetPlayers()) task.spawn(save, pl);
		}
	});
	game.BindToClose(() => {
		if (RunService.IsStudio()) return;
		for (const pl of Players.GetPlayers()) task.spawn(save, pl);
		task.wait(3);
	});
}

export function forget(player: Player) {
	save(player);
	profiles.delete(player);
	loaded.delete(player);
}
