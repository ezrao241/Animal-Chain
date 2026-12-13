// Packs the compiled game (out/ from `npx rbxtsc`, the roblox-ts runtime in include/ and the @rbxts packages it uses)
// into one Roblox place file, build/AnimalChain.rbxlx, laid out exactly as default.project.json describes for Rojo.
// Open the file in Roblox Studio (File > Open from File) and press Play.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let ref = 0;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cdata = (s) => "<![CDATA[" + s.replace(/]]>/g, "]]]]><![CDATA[>") + "]]>";

function item(cls, name, children = [], source) {
	const props = [`<string name="Name">${esc(name)}</string>`];
	if (source !== undefined) props.push(`<ProtectedString name="Source">${cdata(source)}</ProtectedString>`);
	return `<Item class="${cls}" referent="RBX${(++ref).toString(16).toUpperCase().padStart(8, "0")}"><Properties>${props.join("")}</Properties>${children.join("")}</Item>`;
}

/** a folder of compiled files the way Rojo maps them: x.server.luau -> Script, x.client.luau -> LocalScript, other
 *  .luau/.lua -> ModuleScript, init.lua -> the folder itself becomes a ModuleScript */
function tree(dir, name) {
	const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
	const init = entries.find((e) => e.isFile() && /^init\.(luau|lua)$/.test(e.name));
	const kids = [];
	for (const e of entries) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) {
			const t = tree(p, e.name);
			if (t) kids.push(t);
			continue;
		}
		const m = e.name.match(/^(.*?)(\.server|\.client)?\.(luau|lua)$/);
		if (!m || e === init) continue;
		const cls = m[2] === ".server" ? "Script" : m[2] === ".client" ? "LocalScript" : "ModuleScript";
		kids.push(item(cls, m[1], [], fs.readFileSync(p, "utf8")));
	}
	if (init) return item("ModuleScript", name, kids, fs.readFileSync(path.join(dir, init.name), "utf8"));
	return kids.length ? item("Folder", name, kids) : "";
}

for (const need of ["out/server", "out/client", "out/shared", "include/RuntimeLib.lua"])
	if (!fs.existsSync(path.join(root, need))) throw new Error(`missing ${need}: run \`npx rbxtsc\` first`);

// only @rbxts packages with Luau code at runtime (type-only packages have no init.lua)
const rbxts = path.join(root, "node_modules/@rbxts");
const packages = fs.readdirSync(rbxts).filter((p) => fs.existsSync(path.join(rbxts, p, "init.lua")) || fs.existsSync(path.join(rbxts, p, "src")));
const include = item("Folder", "rbxts_include", [
	...fs.readdirSync(path.join(root, "include")).filter((f) => f.endsWith(".lua")).map((f) => item("ModuleScript", f.replace(/\.lua$/, ""), [], fs.readFileSync(path.join(root, "include", f), "utf8"))),
	item("Folder", "node_modules", [item("Folder", "@rbxts", packages.map((p) => tree(path.join(rbxts, p), p)))]),
]);

const xml = [
	'<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">',
	item("ReplicatedStorage", "ReplicatedStorage", [include, tree(path.join(root, "out/shared"), "TS")]),
	item("ServerScriptService", "ServerScriptService", [tree(path.join(root, "out/server"), "TS")]),
	item("StarterPlayer", "StarterPlayer", [item("StarterPlayerScripts", "StarterPlayerScripts", [tree(path.join(root, "out/client"), "TS")])]),
	"</roblox>",
].join("\n");

fs.mkdirSync(path.join(root, "build"), { recursive: true });
const file = path.join(root, "build/AnimalChain.rbxlx");
fs.writeFileSync(file, xml);
console.log(`wrote ${path.relative(root, file)} (${(xml.length / 1024).toFixed(0)} KB, ${ref} instances, packages: ${packages.join(", ")})`);
