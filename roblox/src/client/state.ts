// State shared by the client scripts (both require this one module, so they see the same table).
import type { ProfileView } from "shared/net";

export const state = {
	profile: undefined as ProfileView | undefined,
};
