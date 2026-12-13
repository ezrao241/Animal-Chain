// Gamepass ownership through MarketplaceService. Ownership is checked on join and granted the moment a purchase
// finishes, so a bought pass works straight away without rejoining.
import { MarketplaceService, Players, RunService } from "@rbxts/services";
import { GAMEPASS_IDS, STUDIO_OWNS_UNSET_PASSES, type PassId } from "shared/config";

export const owned = new Map<Player, Partial<Record<PassId, boolean>>>();
let onChange: (player: Player) => void = () => {};
export const onPassesChanged = (f: (player: Player) => void) => (onChange = f);

const ids = GAMEPASS_IDS as Record<string, number>;
const passIds = ["safari", "double", "swift", "lungs", "senses", "secondWind"] as PassId[];

export function checkPasses(player: Player) {
	const mine: Partial<Record<PassId, boolean>> = {};
	for (const pass of passIds) {
		const id = ids[pass];
		if (id === 0) {
			if (RunService.IsStudio() && STUDIO_OWNS_UNSET_PASSES) mine[pass] = true;
			continue;
		}
		const [ok, has] = pcall(() => MarketplaceService.UserOwnsGamePassAsync(player.UserId as unknown as User, id));
		if (ok && has === true) mine[pass] = true;
	}
	owned.set(player, mine);
	return mine;
}

export function promptPass(player: Player, pass: PassId) {
	const id = ids[pass];
	if (id === undefined || id === 0) return false;
	MarketplaceService.PromptGamePassPurchase(player, id);
	return true;
}

export function listenForPurchases() {
	MarketplaceService.PromptGamePassPurchaseFinished.Connect((player, passId, purchased) => {
		if (!purchased) return;
		for (const pass of passIds)
			if (ids[pass] === passId) {
				const mine = owned.get(player) ?? {};
				mine[pass] = true;
				owned.set(player, mine);
				onChange(player);
			}
	});
	Players.PlayerRemoving.Connect((p) => owned.delete(p));
}

export const has = (player: Player | undefined, pass: PassId) => player !== undefined && owned.get(player)?.[pass] === true;
