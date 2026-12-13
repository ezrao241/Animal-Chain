// The player's screen: the animal picker (with unlocks, levels, coats and real facts), the shop for gamepasses, the
// in-round HUD (hunger, thirst, stamina, streak, Pawprints, round clock, danger), toasts, the death card and the
// round results; plus controls for keyboard, gamepad and touch.
import { ContextActionService, Players, ReplicatedStorage, RunService, UserInputService, Workspace } from "@rbxts/services";
import { canPlay, COAT_LEVELS, levelOf, MAX_LEVEL, stats, streak, xpFor } from "shared/economy";
import { ACT, P, PUSH, R, REMOTES_FOLDER, type ClientAction, type ServerPush } from "shared/net";
import { COATS, PASSES } from "shared/passes";
import { ANIMALS, SPECIES, STUDS, type Species } from "shared/species";
import { bar, button, C, clock, corner, label, list, make, pad, stroke } from "./ui";
import { state } from "./state";

const player = Players.LocalPlayer;
const remotes = ReplicatedStorage.WaitForChild(REMOTES_FOLDER);
const act = remotes.WaitForChild(ACT) as RemoteEvent;
const pushes = remotes.WaitForChild(PUSH) as RemoteEvent;
const send = (a: ClientAction) => act.FireServer(a);

const gui = make("ScreenGui", { Name: "AnimalChain", ResetOnSpawn: false, IgnoreGuiInset: true, ZIndexBehavior: Enum.ZIndexBehavior.Sibling }, player.WaitForChild("PlayerGui"));
const panel = (parent: Instance, props: Partial<WritableInstanceProperties<Frame>>) =>
	make("Frame", { BackgroundColor3: C.night, BackgroundTransparency: 0.25, BorderSizePixel: 0, ...props }, parent, [corner(12), pad(12)]);

// ================================================================ HUD
const hud = make("Frame", { BackgroundTransparency: 1, Size: UDim2.fromScale(1, 1), Visible: false }, gui);
const vitals = panel(hud, { Position: new UDim2(0, 16, 1, -16), AnchorPoint: new Vector2(0, 1), Size: new UDim2(0, 280, 0, 168) });
list(4).Parent = vitals;
const hudName = label("", 20, C.ivory, vitals, { Font: Enum.Font.GothamBlack, LayoutOrder: 0 });
const setHunger = bar("Food", C.food, vitals, 1);
const setThirst = bar("Water", C.water, vitals, 2);
const setStamina = bar("Stamina", C.stamina, vitals, 3);
const hudAbility = label("", 14, C.ivoryDim, vitals, { LayoutOrder: 4, RichText: true });
const hudShield = label("", 13, C.gold, vitals, { LayoutOrder: 5 });

const scoreBox = panel(hud, { Position: new UDim2(1, -16, 0, 16), AnchorPoint: new Vector2(1, 0), Size: new UDim2(0, 230, 0, 112) });
list(2).Parent = scoreBox;
const hudPaw = label("", 24, C.gold, scoreBox, { Font: Enum.Font.GothamBlack, LayoutOrder: 0 });
const hudStreak = label("", 16, C.ivory, scoreBox, { Font: Enum.Font.GothamBold, LayoutOrder: 1 });
const hudAlive = label("", 14, C.ivoryDim, scoreBox, { LayoutOrder: 2 });
const hudRound = label("", 14, C.ivoryDim, scoreBox, { LayoutOrder: 3 });

const roundBox = panel(gui, { Position: new UDim2(0.5, 0, 0, 12), AnchorPoint: new Vector2(0.5, 0), Size: new UDim2(0, 260, 0, 46) });
const roundText = label("", 18, C.ivory, roundBox, { Size: UDim2.fromScale(1, 1), TextXAlignment: Enum.TextXAlignment.Center, Font: Enum.Font.GothamBold });

const danger = make("TextLabel", { BackgroundColor3: C.danger, BackgroundTransparency: 0.1, Position: new UDim2(0.5, 0, 0, 70), AnchorPoint: new Vector2(0.5, 0), Size: new UDim2(0, 320, 0, 40), Font: Enum.Font.GothamBlack, TextSize: 20, TextColor3: C.ivory, Visible: false }, hud, [corner(10)]);
const hint = label("WASD move · Shift sprint · C crouch · E eat / drink / catch · Q ability · B shop", 13, C.ivory, hud, {
	Position: new UDim2(1, -16, 1, -16),
	AnchorPoint: new Vector2(1, 1),
	Size: new UDim2(0, 560, 0, 20),
	TextXAlignment: Enum.TextXAlignment.Right,
	TextStrokeTransparency: 0.5,
});
if (UserInputService.TouchEnabled && !UserInputService.KeyboardEnabled) hint.Visible = false;
button("🛒 Shop", hud, () => openShop(), { Position: new UDim2(1, -16, 0, 136), AnchorPoint: new Vector2(1, 0), Size: new UDim2(0, 110, 0, 36), TextSize: 16 });

// ---------------------------------------------------------------- toasts
const toastBox = make("Frame", { BackgroundTransparency: 1, Position: new UDim2(0.5, 0, 1, -190), AnchorPoint: new Vector2(0.5, 1), Size: new UDim2(0, 520, 0, 200) }, gui);
make("UIListLayout", { Padding: new UDim(0, 6), VerticalAlignment: Enum.VerticalAlignment.Bottom, HorizontalAlignment: Enum.HorizontalAlignment.Center, SortOrder: Enum.SortOrder.LayoutOrder }, toastBox);
let toastN = 0;
function toast(text: string, good = false) {
	toastN++;
	const t = make("TextLabel", { Text: text, TextSize: 17, Font: Enum.Font.GothamBold, TextColor3: good ? C.night : C.ivory, BackgroundColor3: good ? C.gold : C.night, BackgroundTransparency: 0.1, AutomaticSize: Enum.AutomaticSize.XY, Size: new UDim2(0, 0, 0, 32), LayoutOrder: toastN, TextWrapped: false }, toastBox, [corner(8), pad(8)]);
	const kids = toastBox.GetChildren().filter((c) => c.IsA("TextLabel"));
	if (kids.size() > 4) kids[0].Destroy();
	task.delay(3.2, () => t.Destroy());
}

// ================================================================ animal picker
const menu = make("Frame", { BackgroundColor3: C.night, BackgroundTransparency: 0.45, Size: UDim2.fromScale(1, 1), Visible: true }, gui);
const menuInner = make("Frame", { BackgroundTransparency: 1, Position: UDim2.fromScale(0.5, 0.5), AnchorPoint: new Vector2(0.5, 0.5), Size: new UDim2(0.94, 0, 0.9, 0) }, menu, [make("UISizeConstraint", { MaxSize: new Vector2(1100, 700) })]);
label("ANIMAL CHAIN", 44, C.gold, menuInner, { Font: Enum.Font.GothamBlack, Size: new UDim2(1, 0, 0, 52), TextXAlignment: Enum.TextXAlignment.Center });
label("Eat, drink, hunt and survive on the savanna. The longer you live, the more every action pays.", 16, C.ivory, menuInner, { Position: new UDim2(0, 0, 0, 52), Size: new UDim2(1, 0, 0, 22), TextXAlignment: Enum.TextXAlignment.Center });
const menuPaw = label("", 20, C.gold, menuInner, { Position: new UDim2(0, 0, 0, 82), Size: new UDim2(0.5, 0, 0, 26), Font: Enum.Font.GothamBlack });
button("🛒 Gamepasses", menuInner, () => openShop(), { Position: new UDim2(1, 0, 0, 78), AnchorPoint: new Vector2(1, 0), Size: new UDim2(0, 170, 0, 36) });

const grid = make("Frame", { BackgroundTransparency: 1, Position: new UDim2(0, 0, 0, 120), Size: new UDim2(0.44, 0, 1, -120) }, menuInner);
make("UIGridLayout", { CellSize: new UDim2(0.5, -6, 0.333, -8), CellPadding: new UDim2(0, 12, 0, 12), SortOrder: Enum.SortOrder.LayoutOrder }, grid);
const detail = panel(menuInner, { Position: new UDim2(0.46, 0, 0, 120), Size: new UDim2(0.54, 0, 1, -120), BackgroundTransparency: 0.1 });
const detailScroll = make("ScrollingFrame", { BackgroundTransparency: 1, Size: UDim2.fromScale(1, 1), CanvasSize: new UDim2(), AutomaticCanvasSize: Enum.AutomaticSize.Y, ScrollBarThickness: 6, BorderSizePixel: 0 }, detail);
list(6).Parent = detailScroll;

let selected: Species = "zebra";
const coatPick = new Map<Species, number>();
const cards = new Map<Species, TextButton>();
const ICON: Record<Species, string> = { lion: "🦁", leopard: "🐆", hyena: "🐺", zebra: "🦓", impala: "🦌", warthog: "🐗" };

for (const [i, s] of ipairs(SPECIES)) {
	const card = make("TextButton", { Text: "", BackgroundColor3: C.ivory, AutoButtonColor: true, LayoutOrder: i }, grid, [corner(10), pad(8)]);
	label(ICON[s] + " " + ANIMALS[s].name, 17, C.ink, card, { Name: "Title", Font: Enum.Font.GothamBlack, Size: new UDim2(1, 0, 0, 24) });
	label("", 13, C.inkSoft, card, { Name: "Sub", Position: new UDim2(0, 0, 0, 26), Size: new UDim2(1, 0, 0, 18) });
	label("", 13, C.acaciaDark, card, { Name: "State", Position: new UDim2(0, 0, 1, -20), Size: new UDim2(1, 0, 0, 18), Font: Enum.Font.GothamBold });
	card.MouseButton1Click.Connect(() => {
		selected = s;
		renderMenu();
	});
	cards.set(s, card);
}

function renderMenu() {
	const prof = state.profile;
	const passes = prof?.passes ?? {};
	const unlocked = prof?.unlocked ?? [];
	menuPaw.Text = `🐾 ${prof?.pawprints ?? 0} Pawprints`;
	for (const s of SPECIES) {
		const card = cards.get(s)!;
		const open = canPlay(s, unlocked, passes);
		const lv = levelOf(prof?.xp[s] ?? 0);
		(card.FindFirstChild("Sub") as TextLabel).Text = ANIMALS[s].role;
		(card.FindFirstChild("State") as TextLabel).Text = open ? `Level ${lv}` : `🔒 ${ANIMALS[s].price} 🐾`;
		card.BackgroundColor3 = s === selected ? C.gold : open ? C.ivory : C.ivoryDim;
		const st = card.FindFirstChildOfClass("UIStroke");
		if (s === selected && !st) stroke(C.ivory, 3, 0).Parent = card;
		if (s !== selected && st) st.Destroy();
	}
	for (const c of detailScroll.GetChildren()) if (!c.IsA("UIListLayout")) c.Destroy();
	const a = ANIMALS[selected];
	const xp = prof?.xp[selected] ?? 0;
	const lv = levelOf(xp);
	const st = stats(selected, { passes, level: lv });
	let o = 0;
	const line = (text: string, size: number, color: Color3, props: Partial<WritableInstanceProperties<TextLabel>> = {}) =>
		label(text, size, color, detailScroll, { LayoutOrder: o++, AutomaticSize: Enum.AutomaticSize.Y, RichText: true, ...props });
	line(`${ICON[selected]} ${a.name}`, 28, C.gold, { Font: Enum.Font.GothamBlack });
	line(`<i>${a.latin}</i> · ${a.role}`, 15, C.ivoryDim);
	line(`Level ${lv}${lv < MAX_LEVEL ? ` · ${xp}/${xpFor(lv + 1)} XP to level ${lv + 1}` : " (max)"}`, 15, C.ivory, { Font: Enum.Font.GothamBold });
	line(
		`Top speed <b>${math.floor(st.sprint * 3.6)} km/h</b> · cruising ${math.floor(st.run * 3.6)} km/h · sprint lasts <b>${math.floor(st.sprintTime)} s</b>`,
		15,
		C.ivory,
	);
	line(`<b>Q · ${a.ability}:</b> ${a.abilityText}`, 15, C.ivory);
	line(a.predator ? `<b>Hunts:</b> ${a.prey.map((p) => ANIMALS[p].name).join(", ")} and carrion` : `<b>Eats:</b> ${a.foods.join(", ")}`, 15, C.ivory);
	line(`<b>Tip:</b> ${a.tip}`, 15, C.ivoryDim);
	for (const f of a.facts) line(`📖 ${f.text} <font color="#b8a27a">(${f.source})</font>`, 14, C.ivoryDim);
	// coats
	const coatRow = make("Frame", { BackgroundTransparency: 1, Size: new UDim2(1, 0, 0, 36), LayoutOrder: o++ }, detailScroll);
	list(8, Enum.FillDirection.Horizontal).Parent = coatRow;
	const chosen = coatPick.get(selected) ?? prof?.coat[selected] ?? 0;
	for (const [i, name] of ipairs(COATS[selected])) {
		const idx = i - 1;
		const open = lv >= COAT_LEVELS[idx];
		button(open ? name : `🔒 ${name} (Lv ${COAT_LEVELS[idx]})`, coatRow, () => {
			if (!open) return toast(`Reach level ${COAT_LEVELS[idx]} as the ${a.name} to wear this coat.`);
			coatPick.set(selected, idx);
			renderMenu();
		}, { Size: new UDim2(0, 0, 1, 0), AutomaticSize: Enum.AutomaticSize.X, TextSize: 14, BackgroundColor3: idx === chosen ? C.gold : open ? C.ivory : C.inkSoft, LayoutOrder: idx });
	}
	const open = canPlay(selected, prof?.unlocked ?? [], passes);
	const actions = make("Frame", { BackgroundTransparency: 1, Size: new UDim2(1, 0, 0, 50), LayoutOrder: o++ }, detailScroll);
	list(10, Enum.FillDirection.Horizontal).Parent = actions;
	if (open) {
		const playBtn = button(`Play as ${a.name}`, actions, () => send({ kind: "spawn", species: selected, coat: chosen }), { Size: new UDim2(0, 240, 1, 0), TextSize: 20, BackgroundColor3: C.gold });
		if (ReplicatedStorage.GetAttribute("Ready") !== true) {
			playBtn.Text = "Building the savanna…";
			ReplicatedStorage.GetAttributeChangedSignal("Ready").Once(() => renderMenu());
		}
	} else {
		const afford = (prof?.pawprints ?? 0) >= a.price;
		button(`Unlock for ${a.price} 🐾`, actions, () => send({ kind: "unlock", species: selected }), { Size: new UDim2(0, 210, 1, 0), BackgroundColor3: afford ? C.gold : C.inkSoft });
		button("All animals: Safari Pass", actions, () => send({ kind: "buyPass", pass: "safari" }), { Size: new UDim2(0, 230, 1, 0), BackgroundColor3: C.acacia, TextColor3: C.ivory });
	}
}

// ================================================================ shop
const shop = panel(gui, { Position: UDim2.fromScale(0.5, 0.5), AnchorPoint: new Vector2(0.5, 0.5), Size: new UDim2(0, 620, 0, 520), Visible: false, BackgroundTransparency: 0.05, ZIndex: 5 });
stroke(C.gold, 2, 0).Parent = shop;
const shopList = make("ScrollingFrame", { BackgroundTransparency: 1, Position: new UDim2(0, 0, 0, 44), Size: new UDim2(1, 0, 1, -44), CanvasSize: new UDim2(), AutomaticCanvasSize: Enum.AutomaticSize.Y, ScrollBarThickness: 6, BorderSizePixel: 0 }, shop);
list(8).Parent = shopList;
label("Gamepasses", 26, C.gold, shop, { Font: Enum.Font.GothamBlack, Size: new UDim2(1, -50, 0, 34) });
button("✕", shop, () => (shop.Visible = false), { Position: new UDim2(1, 0, 0, 0), AnchorPoint: new Vector2(1, 0), Size: new UDim2(0, 36, 0, 36) });
function renderShop() {
	for (const c of shopList.GetChildren()) if (c.IsA("Frame")) c.Destroy();
	const passes = state.profile?.passes ?? {};
	for (const [i, p] of ipairs(PASSES)) {
		const row = make("Frame", { BackgroundColor3: C.ivory, Size: new UDim2(1, -10, 0, 74), LayoutOrder: i }, shopList, [corner(10), pad(10)]);
		label(`${p.icon}  ${p.name}`, 19, C.ink, row, { Font: Enum.Font.GothamBlack, Size: new UDim2(1, -150, 0, 24) });
		label(p.what, 14, C.inkSoft, row, { Position: new UDim2(0, 0, 0, 26), Size: new UDim2(1, -150, 0, 34) });
		const ownedIt = passes[p.id] === true;
		button(ownedIt ? "Owned ✓" : "Buy", row, () => !ownedIt && send({ kind: "buyPass", pass: p.id }), {
			Position: new UDim2(1, 0, 0.5, 0),
			AnchorPoint: new Vector2(1, 0.5),
			Size: new UDim2(0, 130, 0, 40),
			BackgroundColor3: ownedIt ? C.acacia : C.gold,
			TextColor3: ownedIt ? C.ivory : C.ink,
		});
	}
}
function openShop() {
	renderShop();
	shop.Visible = true;
}

// ================================================================ death card and round results
const deathCard = panel(gui, { Position: UDim2.fromScale(0.5, 0.45), AnchorPoint: new Vector2(0.5, 0.5), Size: new UDim2(0, 520, 0, 0), AutomaticSize: Enum.AutomaticSize.Y, Visible: false, BackgroundTransparency: 0.05, ZIndex: 4 });
list(8, Enum.FillDirection.Vertical, Enum.HorizontalAlignment.Center).Parent = deathCard;
const deathTitle = label("", 24, C.ivory, deathCard, { Font: Enum.Font.GothamBlack, TextXAlignment: Enum.TextXAlignment.Center, AutomaticSize: Enum.AutomaticSize.Y, LayoutOrder: 1 });
const deathStats = label("", 17, C.gold, deathCard, { TextXAlignment: Enum.TextXAlignment.Center, LayoutOrder: 2, Font: Enum.Font.GothamBold });
const deathFact = label("", 15, C.ivoryDim, deathCard, { TextXAlignment: Enum.TextXAlignment.Center, AutomaticSize: Enum.AutomaticSize.Y, LayoutOrder: 3, RichText: true });
button("Choose your next animal", deathCard, () => {
	deathCard.Visible = false;
	menu.Visible = true;
	renderMenu();
}, { Size: new UDim2(0, 260, 0, 44), LayoutOrder: 4 });

const results = panel(gui, { Position: new UDim2(0.5, 0, 0, 70), AnchorPoint: new Vector2(0.5, 0), Size: new UDim2(0, 360, 0, 0), AutomaticSize: Enum.AutomaticSize.Y, Visible: false, ZIndex: 3 });
list(4).Parent = results;

pushes.OnClientEvent.Connect((msg: ServerPush) => {
	if (msg.kind === "profile") {
		state.profile = msg.profile;
		if (menu.Visible) renderMenu();
		if (shop.Visible) renderShop();
	} else if (msg.kind === "toast") toast(msg.text, msg.good);
	else if (msg.kind === "death") {
		hud.Visible = false;
		deathTitle.Text = `Your ${ANIMALS[msg.species].name.lower()} ${msg.cause}`;
		deathStats.Text = `Lived ${clock(msg.seconds)} · earned ${msg.earned} 🐾 · streak lost`;
		deathFact.Text = `Did you know? ${msg.fact} <font color="#b8a27a">(${msg.source})</font>`;
		deathCard.Visible = true;
	} else if (msg.kind === "roundOver") {
		for (const c of results.GetChildren()) if (c.IsA("TextLabel")) c.Destroy();
		label("Round over", 22, C.gold, results, { Font: Enum.Font.GothamBlack, LayoutOrder: 0 });
		if (msg.ranking.size() === 0) label("Nobody scored this round.", 15, C.ivory, results, { LayoutOrder: 1 });
		for (const [i, r] of ipairs(msg.ranking)) label(`${i}. ${r.name} (${ANIMALS[r.species].name}) ${r.points} 🐾`, 16, i === 1 ? C.gold : C.ivory, results, { LayoutOrder: i });
		label(msg.you > 0 ? `You placed #${msg.you}.` : "Score this round to get on the board.", 15, C.ivoryDim, results, { LayoutOrder: 99 });
		results.Visible = true;
		task.delay(10, () => (results.Visible = false));
	} else if (msg.kind === "leap") {
		const ch = player.Character;
		const root = ch?.PrimaryPart;
		const hum = ch?.FindFirstChildOfClass("Humanoid");
		if (root && hum) {
			hum.ChangeState(Enum.HumanoidStateType.Jumping);
			const f = new Vector3(root.CFrame.LookVector.X, 0, root.CFrame.LookVector.Z).Unit;
			root.AssemblyLinearVelocity = f.mul(13.3 * STUDS).add(new Vector3(0, 74, 0));
		}
	} else if (msg.kind === "secondWind") {
		toast("❤ Second Wind used for this round.", true);
	}
});

// ================================================================ camera: a slow flight over the plains in the menu
const CAM_DISTANCE: Record<Species, number> = { lion: 24, zebra: 26, hyena: 18, leopard: 17, impala: 18, warthog: 15 };
let menuAngle = 0;
RunService.RenderStepped.Connect((dt) => {
	const cam = Workspace.CurrentCamera;
	if (!cam) return;
	if (!player.Character) {
		cam.CameraType = Enum.CameraType.Scriptable;
		menuAngle += dt * 0.03;
		const at = new Vector3(math.cos(menuAngle) * 380, 120, math.sin(menuAngle) * 260);
		cam.CFrame = CFrame.lookAt(at, new Vector3(0, 10, 0));
	}
});
player.CharacterAdded.Connect((ch) => {
	const cam = Workspace.CurrentCamera!;
	cam.CameraType = Enum.CameraType.Custom;
	const hum = ch.WaitForChild("Humanoid") as Humanoid;
	cam.CameraSubject = hum;
	const s = ch.GetAttribute("Species") as Species | undefined;
	// start each life at a framing that suits the animal's size, then let the player zoom freely
	const d = s ? CAM_DISTANCE[s] : 20;
	player.CameraMinZoomDistance = d;
	player.CameraMaxZoomDistance = d;
	task.delay(0.3, () => {
		player.CameraMinZoomDistance = 6;
		player.CameraMaxZoomDistance = 90;
	});
	menu.Visible = false;
	deathCard.Visible = false;
	hud.Visible = true;
	sprinting = false;
	crouching = false;
});

// ================================================================ controls
let sprinting = false,
	crouching = false;
ContextActionService.BindAction(
	"AC_Interact",
	(_, st) => {
		if (st === Enum.UserInputState.Begin) send({ kind: "interact" });
		return Enum.ContextActionResult.Sink;
	},
	true,
	Enum.KeyCode.E,
	Enum.KeyCode.ButtonX,
);
ContextActionService.BindAction(
	"AC_Ability",
	(_, st) => {
		if (st === Enum.UserInputState.Begin) send({ kind: "ability" });
		return Enum.ContextActionResult.Sink;
	},
	true,
	Enum.KeyCode.Q,
	Enum.KeyCode.ButtonY,
);
ContextActionService.BindAction(
	"AC_Sprint",
	(_, st, input) => {
		const touch = input.UserInputType === Enum.UserInputType.Touch;
		if (touch) {
			if (st === Enum.UserInputState.Begin) sprinting = !sprinting;
		} else if (st === Enum.UserInputState.Begin) sprinting = true;
		else if (st === Enum.UserInputState.End || st === Enum.UserInputState.Cancel) sprinting = false;
		send({ kind: "sprint", on: sprinting });
		return Enum.ContextActionResult.Sink;
	},
	true,
	Enum.KeyCode.LeftShift,
	Enum.KeyCode.ButtonL3,
);
ContextActionService.BindAction(
	"AC_Crouch",
	(_, st) => {
		if (st === Enum.UserInputState.Begin) {
			crouching = !crouching;
			send({ kind: "crouch", on: crouching });
		}
		return Enum.ContextActionResult.Sink;
	},
	true,
	Enum.KeyCode.C,
	Enum.KeyCode.ButtonB,
);
ContextActionService.SetTitle("AC_Interact", "Eat");
ContextActionService.SetTitle("AC_Ability", "Q");
ContextActionService.SetTitle("AC_Sprint", "Run");
ContextActionService.SetTitle("AC_Crouch", "Low");
ContextActionService.SetPosition("AC_Interact", new UDim2(1, -150, 1, -160));
ContextActionService.SetPosition("AC_Ability", new UDim2(1, -90, 1, -220));
ContextActionService.SetPosition("AC_Sprint", new UDim2(1, -210, 1, -100));
ContextActionService.SetPosition("AC_Crouch", new UDim2(1, -220, 1, -200));
UserInputService.InputBegan.Connect((input, processed) => {
	if (processed) return;
	if (input.KeyCode === Enum.KeyCode.B) shop.Visible ? (shop.Visible = false) : openShop();
});

// ================================================================ HUD refresh (10 Hz)
let hudAt = 0;
RunService.Heartbeat.Connect(() => {
	const t = os.clock();
	if (t < hudAt) return;
	hudAt = t + 0.1;
	const server = Workspace.GetServerTimeNow();
	const phase = ReplicatedStorage.GetAttribute(R.phase) as string | undefined;
	const endsAt = (ReplicatedStorage.GetAttribute(R.endsAt) as number | undefined) ?? server;
	const n = (ReplicatedStorage.GetAttribute(R.number) as number | undefined) ?? 1;
	roundText.Text = phase === "break" ? `Next round in ${math.ceil(endsAt - server)}` : `Round ${n} · ${clock(endsAt - server)}`;
	const prof = state.profile;
	const ch = player.Character;
	const s = ch?.GetAttribute("Species") as Species | undefined;
	if (!ch || !s || !hud.Visible) return;
	const lv = levelOf(prof?.xp[s] ?? 0);
	hudName.Text = `${ICON[s]} ${ANIMALS[s].name} · Lv ${lv}`;
	setHunger((player.GetAttribute(P.hunger) as number | undefined) ?? 100);
	setThirst((player.GetAttribute(P.thirst) as number | undefined) ?? 100);
	setStamina((player.GetAttribute(P.stamina) as number | undefined) ?? 100);
	const ready = (player.GetAttribute(P.abilityReady) as number | undefined) ?? 0;
	hudAbility.Text = ready > server ? `Q ${ANIMALS[s].ability}: ready in ${math.ceil(ready - server)} s` : `<b>Q ${ANIMALS[s].ability}: ready</b>`;
	const shield = (player.GetAttribute(P.shield) as number | undefined) ?? 0;
	hudShield.Text = shield > server ? `🛡 Spawn shield ${math.ceil(shield - server)} s (attacking ends it)` : "";
	const since = (player.GetAttribute(P.alive) as number | undefined) ?? server;
	const aliveFor = server - since;
	hudPaw.Text = `🐾 ${prof?.pawprints ?? 0}`;
	hudStreak.Text = `Streak x${string.format("%.2f", streak(aliveFor))}${prof?.passes.double ? " · x2 pass" : ""}`;
	hudAlive.Text = `Alive ${clock(aliveFor)} · next streak step in ${60 - (math.floor(aliveFor) % 60)} s`;
	hudRound.Text = `This round: ${(player.GetAttribute(P.round) as number | undefined) ?? 0} 🐾`;
	const d = player.GetAttribute(P.danger) as number | undefined;
	danger.Visible = d !== undefined && d < 18;
	if (d !== undefined) danger.Text = `⚠ Predator ${d} m away!`;
});

renderMenu();
