// The cart rated with the same rules: whole packs, not values per 100 g.
import test from "node:test";
import assert from "node:assert/strict";
import { loadRuleBase } from "../assistant/rules.js";
import { cartSummary } from "../assistant/cart.js";
import { dailyTargets } from "../assistant/targets.js";
import { parseSize } from "../assistant/units.js";
import { dumpCatalogue } from "./helpers/dump.js";

const rb = loadRuleBase();
const catalogue = dumpCatalogue();
const cake = catalogue.byId.get(1332164072); // Marbré goût chocolat, 250 g, 429.493 kcal per 100 g
const withPack = catalogue.products.filter((p) => p.id !== cake.id && p.per100.energyKcal != null && parseSize(p.packSizeText).value != null);
const other = withPack[0];
const noPack = catalogue.products.find((p) => p.per100.energyKcal != null && parseSize(p.packSizeText).value == null);

test("energy of whole packs, not the sum of values per 100 g", () => {
  const s = cartSummary(rb, catalogue, [{ productId: cake.id, quantity: 2 }, { productId: other.id, quantity: 1 }]);
  const pack = (p) => Math.round((p.per100.energyKcal * parseSize(p.packSizeText).value) / 100);
  assert.equal(pack(cake), 1074);
  assert.equal(s.energyOfPacksKcal, 2 * 1074 + pack(other));
  assert.equal(s.units, 3);
  assert.equal(s.meanEnergyDensityKcalPer100g, Math.round((2 * cake.per100.energyKcal + other.per100.energyKcal) / 3));
  assert.equal(s.items[0].packKcal, 1074);
});

test("the cart light weights each item by its grams", () => {
  const s = cartSummary(rb, catalogue, [{ productId: cake.id, quantity: 1 }]);
  assert.equal(s.cartLight.nutrients.sugars.value, 29);
  assert.equal(s.cartLight.nutrients.sugars.colour, "red");
  assert.match(s.cartLight.nutrients.sugars.reason, /Sugars 29 g per 100 g of the cart: red/);
});

test("the share of the daily maximum comes from the computed target", () => {
  const targets = dailyTargets({ age: 24, gender: "male", height: 170, weight: 65, goal: "loseWeight" }, "bmr");
  const s = cartSummary(rb, catalogue, [{ productId: cake.id, quantity: 1 }], targets);
  assert.deepEqual(s.dailyTarget, { min: 1198, max: 1358 });
  assert.equal(s.shareOfDailyMaximumPercent, Math.round((1074 / 1358) * 100));
});

test("products without a pack size are named, not guessed", () => {
  assert.ok(noPack, "the dump has a product without a pack size");
  const s = cartSummary(rb, catalogue, [{ productId: noPack.id, quantity: 1 }]);
  assert.deepEqual(s.energyMissingFor, [noPack.name]);
  assert.equal(s.energyOfPacksKcal, 0);
});

test("an empty cart and unknown ids", () => {
  const s = cartSummary(rb, catalogue, [{ productId: -1, quantity: 1 }]);
  assert.equal(s.units, 0);
  assert.equal(s.meanEnergyDensityKcalPer100g, null);
});
