// Core-loop numbers: node --import ./tests/register.mjs --test tests/economy.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
const eco = await import("../src/shared/economy.ts");
const sp = await import("../src/shared/species.ts");
const none = { passes: {}, level: 1 };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("streak: x1 at birth, +0.25 a minute, capped at x3", () => {
  assert.equal(eco.streak(0), 1);
  assert.equal(eco.streak(59), 1);
  assert.equal(eco.streak(60), 1.25);
  assert.equal(eco.streak(480), 3);
  assert.equal(eco.streak(1e5), 3);
});

test("payouts: prey bonus, streak, Double Pawprints doubles coins but not XP", () => {
  assert.deepEqual(eco.payout("hunt", 0, none, "zebra"), { coins: 18, xp: 18 });
  assert.deepEqual(eco.payout("hunt", 0, { passes: { double: true }, level: 1 }, "zebra"), { coins: 36, xp: 18 });
  assert.equal(eco.payout("graze", 120, none).coins, 5); // 3 x 1.5 = 4.5, rounds up
  assert.equal(eco.payout("survivor", 600, none).coins, 75);
});

test("species levels", () => {
  for (const [xp, lv] of [[0, 1], [49, 1], [50, 2], [199, 2], [200, 3], [800, 5], [4049, 9], [4050, 10], [1e9, 10]]) assert.equal(eco.levelOf(xp), lv, `xp ${xp}`);
});

test("gamepasses and levels change the animal by the advertised amounts", () => {
  assert.equal(eco.stats("lion", none).sprint, 22);
  close(eco.stats("lion", { passes: { swift: true }, level: 1 }).sprint, 22 * 1.08);
  close(eco.stats("lion", { passes: {}, level: 10 }).sprint, 22 * 1.09);
  close(eco.stats("zebra", { passes: { lungs: true }, level: 1 }).sprintTime, 30 * 1.4);
  close(eco.stats("zebra", { passes: { lungs: true }, level: 1 }).recover, 15 / 1.25);
  assert.equal(eco.stats("impala", { passes: { senses: true }, level: 1 }).senses, 60);
  assert.equal(eco.stats("impala", none).senses, 18);
  close(eco.stats("impala", { passes: {}, level: 10 }).cooldown, 6 * (1 - 9 * 0.03));
});

test("unlocks: grazers free, predators bought or opened by the Safari Pass", () => {
  assert.equal(eco.canPlay("lion", [], {}), false);
  assert.equal(eco.canPlay("zebra", [], {}), true);
  assert.equal(eco.canPlay("lion", ["lion"], {}), true);
  assert.equal(eco.canPlay("leopard", [], { safari: true }), true);
});

test("prey-size matchups (game rule)", () => {
  assert.equal(sp.canEat("lion", "zebra"), true);
  assert.equal(sp.canEat("leopard", "zebra"), false);
  assert.deepEqual(sp.threatsTo("lion"), []);
  assert.deepEqual(sp.threatsTo("zebra").sort(), ["hyena", "lion"]);
});

test("the grind: the first predator takes a few lives, not one and not dozens", () => {
  // a quiet 5-minute zebra life: graze every 40 s, drink every 2 min, two escapes, paid minutes
  let total = 0;
  for (let s = 0; s < 300; s++) {
    if (s % 40 === 39) total += eco.payout("graze", s, none).coins;
    if (s % 120 === 119) total += eco.payout("drink", s, none).coins;
    if (s === 90 || s === 200) total += eco.payout("escape", s, none).coins;
    if (s % 60 === 59) total += eco.payout("minute", s + 1, none).coins;
  }
  const lives = sp.ANIMALS.hyena.price / total;
  console.log(`quiet 5-min zebra life: ${total} Pawprints; hyena = ${lives.toFixed(1)} lives, lion = ${(sp.ANIMALS.lion.price / total).toFixed(1)} lives`);
  assert.ok(lives > 1 && lives < 6);
});
