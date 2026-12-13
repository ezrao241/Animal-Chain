// Small helpers for building the interface in code, in the game's palette (grass gold, acacia green, warm ivory).
export const C = {
	ivory: Color3.fromRGB(246, 238, 222),
	ivoryDim: Color3.fromRGB(222, 210, 186),
	gold: Color3.fromRGB(214, 170, 72),
	goldDeep: Color3.fromRGB(168, 124, 44),
	acacia: Color3.fromRGB(86, 104, 52),
	acaciaDark: Color3.fromRGB(46, 58, 30),
	ink: Color3.fromRGB(40, 32, 24),
	inkSoft: Color3.fromRGB(96, 82, 66),
	night: Color3.fromRGB(24, 20, 16),
	danger: Color3.fromRGB(206, 72, 52),
	water: Color3.fromRGB(70, 140, 190),
	food: Color3.fromRGB(222, 146, 58),
	stamina: Color3.fromRGB(120, 176, 80),
};

type Props<T extends Instance> = Partial<WritableInstanceProperties<T>>;

export function make<K extends keyof CreatableInstances>(cls: K, props: Props<CreatableInstances[K]>, parent?: Instance, children?: Instance[]): CreatableInstances[K] {
	const inst = new Instance(cls);
	for (const [k, v] of pairs(props as object)) (inst as unknown as Record<string, unknown>)[k as string] = v;
	if (children) for (const c of children) c.Parent = inst;
	if (parent) inst.Parent = parent;
	return inst;
}

export const corner = (r = 10) => make("UICorner", { CornerRadius: new UDim(0, r) });
export const pad = (p = 10) => make("UIPadding", { PaddingTop: new UDim(0, p), PaddingBottom: new UDim(0, p), PaddingLeft: new UDim(0, p), PaddingRight: new UDim(0, p) });
export const stroke = (color = C.goldDeep, thick = 1.5, tr = 0.2) => make("UIStroke", { Color: color, Thickness: thick, Transparency: tr, ApplyStrokeMode: Enum.ApplyStrokeMode.Border });
export const list = (gapPx = 6, dir: Enum.FillDirection = Enum.FillDirection.Vertical, align: Enum.HorizontalAlignment = Enum.HorizontalAlignment.Left) =>
	make("UIListLayout", { Padding: new UDim(0, gapPx), FillDirection: dir, HorizontalAlignment: align, SortOrder: Enum.SortOrder.LayoutOrder });

export function label(text: string, size: number, color: Color3, parent: Instance, props: Props<TextLabel> = {}) {
	return make(
		"TextLabel",
		{ Text: text, TextSize: size, TextColor3: color, Font: Enum.Font.GothamMedium, BackgroundTransparency: 1, Size: new UDim2(1, 0, 0, size + 6), TextXAlignment: Enum.TextXAlignment.Left, TextWrapped: true, ...props },
		parent,
	);
}

export function button(text: string, parent: Instance, onClick: () => void, props: Props<TextButton> = {}) {
	const b = make(
		"TextButton",
		{ Text: text, TextSize: 18, Font: Enum.Font.GothamBold, TextColor3: C.ink, BackgroundColor3: C.gold, AutoButtonColor: true, Size: new UDim2(0, 160, 0, 40), ...props },
		parent,
		[corner(8)],
	);
	b.MouseButton1Click.Connect(onClick);
	return b;
}

/** a labelled bar; returns a setter taking 0..100 */
export function bar(name: string, color: Color3, parent: Instance, order: number) {
	const row = make("Frame", { BackgroundTransparency: 1, Size: new UDim2(1, 0, 0, 20), LayoutOrder: order }, parent);
	label(name, 13, C.ivory, row, { Size: new UDim2(0, 64, 1, 0), Font: Enum.Font.GothamBold });
	const back = make("Frame", { BackgroundColor3: C.night, BackgroundTransparency: 0.35, Position: new UDim2(0, 68, 0.5, -6), Size: new UDim2(1, -70, 0, 12) }, row, [corner(6)]);
	const fill = make("Frame", { BackgroundColor3: color, Size: new UDim2(1, 0, 1, 0) }, back, [corner(6)]);
	return (v: number) => {
		fill.Size = new UDim2(math.clamp(v / 100, 0, 1), 0, 1, 0);
		fill.BackgroundColor3 = v < 25 ? C.danger : color;
	};
}

export const clock = (s: number) => {
	const t = math.max(0, math.floor(s));
	return `${math.floor(t / 60)}:${string.format("%02d", t % 60)}`;
};
