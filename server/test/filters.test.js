// R5: the assistant filters and sorts the shop list with the label rules.
import test from "node:test";
import assert from "node:assert/strict";
import { loadRuleBase, NUTRIENTS } from "../assistant/rules.js";
import { productFacts } from "../assistant/facts.js";
import { findProducts, MAX_IDS } from "../assistant/filters.js";
import { buildCatalogue } from "../assistant/catalogue.js";
import { dumpCatalogue } from "./helpers/dump.js";

const rb = loadRuleBase();
const catalogue = dumpCatalogue();
const colour = (id, n) => productFacts(rb, catalogue.byId.get(id)).lights[n].colour;

test("green-only and no-red limits hold for every product in the result", () => {
  const found = findProducts(rb, catalogue, { foodGroup: "Sugary snacks", greenOnlyFor: ["sugars"], noRedFor: ["fat", "saturates", "salt"] });
  assert.equal(found.ok, true);
  const expected = catalogue.products.filter((p) => {
    if (p.group !== "Sugary snacks") return false;
    const f = productFacts(rb, p);
    return f.lights.sugars.colour === "green" && ["fat", "saturates", "salt"].every((n) => f.lights[n].colour && f.lights[n].colour !== "red");
  });
  assert.equal(found.total, expected.length);
  for (const id of found.productIds) {
    assert.equal(colour(id, "sugars"), "green");
    for (const n of ["fat", "saturates", "salt"]) assert.notEqual(colour(id, n), "red");
  }
  assert.match(found.text, /^Sugary snacks, green light for sugars, no red light for fat, saturates and salt\.$/);
});

test("the slug spellings of a group are merged", () => {
  const a = findProducts(rb, catalogue, { foodGroup: "Sugary snacks" });
  const b = findProducts(rb, catalogue, { foodGroup: "sugary-snacks" });
  assert.equal(a.total, b.total);
  assert.equal(a.total, catalogue.products.filter((p) => p.group === "Sugary snacks").length);
  assert.ok(a.total > 403, "includes the 35 products filed under sugary-snacks");
});

test("sorting by energy per 100 g", () => {
  const asc = findProducts(rb, catalogue, { foodGroup: "Beverages", sortBy: "energy" });
  const kcal = asc.productIds.map((id) => catalogue.byId.get(id).per100.energyKcal).filter((v) => v != null);
  for (let i = 1; i < kcal.length; i++) assert.ok(kcal[i] >= kcal[i - 1]);
  const desc = findProducts(rb, catalogue, { foodGroup: "Beverages", sortBy: "energy", order: "desc" });
  assert.ok(catalogue.byId.get(desc.productIds[0]).per100.energyKcal >= catalogue.byId.get(desc.productIds.at(-1)).per100.energyKcal);
  assert.match(asc.text, /sorted by energy per 100 g, lowest first/);
});

test("all products without red lights, capped for the list, counted in full", () => {
  const found = findProducts(rb, catalogue, { noRedFor: NUTRIENTS });
  assert.ok(found.total > MAX_IDS);
  assert.equal(found.productIds.length, MAX_IDS);
  assert.equal(found.searched, catalogue.products.length);
  assert.equal(found.top.length, 6);
});

test("products without the value of a limit are left out and counted", () => {
  const base = catalogue.byId.get(1332164072);
  const noSugars = { ...base, id: 1, name: "No sugars value", per100: { ...base.per100, sugars: null } };
  const lowSugars = { ...base, id: 2, name: "Low sugars", per100: { ...base.per100, sugars: 1 } };
  const small = buildCatalogue([noSugars, lowSugars]);
  const found = findProducts(rb, small, { greenOnlyFor: ["sugars"] });
  assert.equal(found.withoutValue, 1);
  assert.deepEqual(found.productIds, [2]);
});

test("an unknown food group is refused with the list of groups", () => {
  const found = findProducts(rb, catalogue, { foodGroup: "Pizza" });
  assert.equal(found.ok, false);
  assert.ok(found.foodGroups.includes("Sugary snacks"));
});

test("name search ignores case and accents", () => {
  const found = findProducts(rb, catalogue, { search: "creme" });
  assert.ok(found.total > 0);
  assert.ok(found.top.some((f) => /crème/i.test(`${f.name} ${f.brand}`)));
});

test("no match leaves the list alone", () => {
  const found = findProducts(rb, catalogue, { search: "zzzz-no-such-food" });
  assert.equal(found.total, 0);
  assert.match(found.message, /No product matches.*The shop list is not changed/);
});
