# Animal Chain for Roblox

The savanna survival game rebuilt as a Roblox experience. Six real animals (lion, leopard, spotted hyena, plains zebra,
impala, warthog), the same speeds, prey matchups and sourced facts as the web game (`docs/wildlife-sources.md`), a
progression loop that carries over between sessions, and six gamepasses with real gameplay advantages.

## Play it in Roblox Studio (5 minutes)

1. Install [Roblox Studio](https://create.roblox.com/) and sign in.
2. Download `roblox/build/AnimalChain.rbxlx` from this repository (on GitHub, open the file and press **Download raw file**).
3. In Studio: **File > Open from File** and pick `AnimalChain.rbxlx`. The place looks empty in edit mode; the savanna is
   generated when the game starts.
4. Press **Play** (F5). The terrain takes a few seconds to build, then the animal picker appears.
5. Optional, for saved progress while testing: **Home > Game Settings > Security > Enable Studio Access to API Services**
   (needs the place to be published first, step 1 of the next section).
6. Optional, for the moving grass blades: select **Workspace > Terrain** in the Explorer and tick **Decoration**.

In Studio every gamepass counts as owned while its ID is still 0 (`STUDIO_OWNS_UNSET_PASSES` in
`src/shared/config.ts`), so each perk can be tried before the passes exist. On live servers that never applies.

## Publish it and sell the gamepasses

1. In Studio: **File > Publish to Roblox**, give it a name and description, and publish.
2. Open the [Creator Dashboard](https://create.roblox.com/dashboard/creations), pick the experience, then
   **Monetization > Passes > Create a Pass**. Make these six (suggested prices in Robux):

   | Pass | What it does in the game | Suggested price |
   | --- | --- | --- |
   | Safari Pass | All six animals open right away, lion and leopard included | 199 |
   | Double Pawprints | Every action pays twice the Pawprints | 149 |
   | Swift | +8% run and sprint speed as every animal | 99 |
   | Iron Lungs | Sprint 40% longer, get your breath back 25% faster | 99 |
   | Keen Senses | Threats and prey outlined through grass up to 60 m (18 m without it, and sneaking predators show) | 149 |
   | Second Wind | Once per round, when caught you slip away with your streak kept (the hunter still gets its meal) | 249 |

3. For each pass, put it **On Sale**, set the price, and copy its **Pass ID** (the number in the pass's URL).
4. Paste the six IDs into `GAMEPASS_IDS` in `roblox/src/shared/config.ts`, rebuild (below) and open the new
   `build/AnimalChain.rbxlx`, then **File > Publish to Roblox** again. Or, without rebuilding: in Studio open
   **ReplicatedStorage > TS > config** and change the numbers in `GAMEPASS_IDS` there, then publish.
5. Set the experience to Public in **Creator Dashboard > Configure > Visibility** when you're ready.

## The core loop

1. **Pick an animal.** Zebra, impala and warthog are free. Hyena (400), leopard (900) and lion (1500) are bought once with
   Pawprints, or all at once with the Safari Pass.
2. **Survive.** Food and water run down. Grazers eat fresh green grass patches (impala also browse acacias, warthogs dig
   roots at burrows); predators catch prey in front of them or scavenge carcasses. Everyone drinks at the watering
   holes. Running out of food or water kills you.
3. **Earn Pawprints** for every meal, drink, hunt, escape, kick and minute alive. A **survival streak** multiplies all of
   it: x1 at birth, +0.25 every minute, up to x3 after 8 minutes. Dying loses the streak, so every risk counts.
4. **Round end (every 5 minutes):** survivors get a bonus (25 x streak), the round's top earners are shown, and play
   carries straight on.
5. **Progress between sessions:** Pawprints unlock predators; species XP raises each animal's level (max 10). Every
   level adds +1% speed, +3% sprint time and -3% ability cooldown, and levels 3 and 6 open real natural coat colours
   (black-maned lion, strawberry and black leopard, polka-dot zebra and more).

Controls: WASD move, Shift sprint, C crouch (predators creep up unseen), E eat / drink / catch, Q species ability, B shop.
Phones and gamepads get on-screen and button controls.

## Accuracy

Speeds, sprint times, prey lists, the hyena clan rule and every fact on the animal cards and death cards come from the
web game and its sources (`docs/wildlife-sources.md`, `lib/species-facts.ts`). These are game rules, not facts:
Pawprints, levels, gamepass boosts, the predator-heavy wildlife mix (`WILDLIFE` in config.ts), catch reach, the noticing
distances of grazers and the 15-minute day.

## Working on the code

The game is written in TypeScript with [roblox-ts](https://roblox-ts.com), which compiles to Luau and type-checks every
Roblox API call.

```bash
cd roblox
npm install
npm run build   # rbxtsc -> out/, then packs build/AnimalChain.rbxlx
npm test        # core-loop numbers (streak, payouts, levels, pass effects, unlock grind)
```

For live editing, install [Rojo](https://rojo.space), run `npm run watch` and `rojo serve` here, and connect from the
Rojo plugin in Studio (`default.project.json` maps the same layout as the place file).

- `src/shared/`: species data, economy (the core loop in numbers), gamepass list, config, remote message types.
- `src/server/`: world generation (`world.ts`), animal models (`animals.ts`), rules for every animal (`beasts.ts`),
  wildlife AI (`wildlife.ts`), saves (`data.ts`), gamepasses (`passes.ts`), rounds and requests (`main.server.ts`).
- `src/client/`: HUD, menus and controls (`main.client.ts`), animation and outlines (`animate.client.ts`).
