// R1: one source of truth. The assistant's rule base is the store's own label
// rules, and it gives the colour of the store's label code for every product.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { loadRuleBase, lightFor, labelBasis, productLights, matchesBands, BAND_COLOUR, rulesTable, NUTRIENTS, NAMES } from "../assistant/rules.js";
import { parseSize } from "../assistant/units.js";
import { dumpProducts, CLIENT_THRESHOLDS, STORE_GET_COLOR } from "./helpers/dump.js";

const require = createRequire(import.meta.url);
const SERVER = require("../config/thresholds.json");
const HEX = { "#89C22E": "green", "#FECB02": "amber", "#F15829": "red" };

// The store's getColor.js as it is. Its JSON import is replaced with the same
// JSON, because Node needs an import attribute for JSON files.
async function storeGetColor() {
  const src = fs.readFileSync(STORE_GET_COLOR, "utf8");
  const json = fs.readFileSync(CLIENT_THRESHOLDS, "utf8");
  const patched = src.replace(/import\s+THRESHOLDS\s+from\s+["']\.\/thresholds\.json["'];?/, `const THRESHOLDS = ${json};`);
  assert.notEqual(patched, src, "getColor.js does not import thresholds.json in the expected way");
  const mod = await import("data:text/javascript;base64," + Buffer.from(patched).toString("base64"));
  return mod.default;
}

test("the server's label block equals the client's thresholds", () => {
  const client = JSON.parse(fs.readFileSync(CLIENT_THRESHOLDS, "utf8"));
  assert.deepEqual(SERVER.label, client);
  const rb = loadRuleBase();
  assert.deepEqual(rb.thresholds, { grams: client.grams, ml: client.ml });
  assert.deepEqual(rb.portionOver, client.portionOver);
  assert.equal(rb.version, client.version);
});

test("the label rules are the UK criteria: drinks keep 0.3 g salt as low, portions over 100 g and 150 ml", () => {
  const rb = loadRuleBase();
  assert.equal(rb.thresholds.ml.salt.LOW, 0.3);
  assert.equal(rb.thresholds.grams.salt.LOW, 0.3);
  assert.deepEqual(rb.portionOver, { grams: 100, ml: 150 });
});

test("the rule base refuses an incomplete label block", () => {
  const broken = structuredClone(SERVER);
  delete broken.label.grams.fat.HIGH_PORTION;
  assert.throws(() => loadRuleBase(broken), /label.grams.fat.HIGH_PORTION is missing/);
  const noCutoff = structuredClone(SERVER);
  delete noCutoff.label.portionOver;
  assert.throws(() => loadRuleBase(noCutoff), /no complete 'label' block/);
  const missing = structuredClone(SERVER);
  delete missing.label;
  assert.throws(() => loadRuleBase(missing), /no complete 'label' block/);
});

test("same colour as the store's label for every product and nutrient", async () => {
  const getColor = await storeGetColor();
  const ruleBase = loadRuleBase();
  const products = dumpProducts();
  let compared = 0;
  let portionReds = 0;
  const differences = [];
  for (const p of products) {
    const pack = parseSize(p.packSizeText);
    const serving = parseSize(p.servingSizeText);
    const basis = labelBasis(p.packSizeText, p.servingSizeText);
    for (const n of NUTRIENTS) {
      const per100 = p.per100[n];
      // As the label components call it: the amount in one serving, rounded by toFixed(1) (NutrientsData.js).
      const inServing = ((per100 * serving.value) / 100).toFixed(1);
      const store = HEX[getColor(NAMES[n], per100, inServing, serving.value, serving.unit, pack.unit)];
      const light = lightFor(ruleBase, n, per100, basis);
      if (light.rule === "high-per-portion") portionReds++;
      compared++;
      if (store !== light.colour) differences.push({ id: p.id, n, pack: p.packSizeText, serving: p.servingSizeText, store, ours: light.colour });
    }
  }
  assert.equal(compared, products.length * 4);
  assert.deepEqual(differences.slice(0, 5), []);
  assert.ok(portionReds > 0, "the per-portion rule never applied");
});

test("the colour does not depend on the pack: only the stated serving counts", () => {
  const rb = loadRuleBase();
  // 10 g of salt per 100 g is red anyway; take a value that only the portion rule can make red.
  const bigPack = { per100: { fat: 15, saturates: 1, sugars: 1, salt: 0.1 }, packSizeText: "1kg", servingSizeText: "30g" };
  assert.equal(productLights(rb, bigPack).fat.colour, "amber"); // 150 g of fat in the pack does not count
  const bigServing = { ...bigPack, servingSizeText: "150g" };
  assert.equal(productLights(rb, bigServing).fat.colour, "red"); // 22.5 g in a 150 g serving is above 21 g
  const smallServing = { ...bigPack, servingSizeText: "100g" };
  assert.equal(productLights(rb, smallServing).fat.colour, "amber"); // the rule applies only above 100 g
  const noServing = { ...bigPack, servingSizeText: null };
  assert.equal(productLights(rb, noServing).fat.colour, "amber");
});

test("drinks: per 100 ml, salt green up to 0.3 g, portion rule above 150 ml", () => {
  const rb = loadRuleBase();
  const drink = (salt, sugars, serving) => ({ per100: { fat: 0, saturates: 0, sugars, salt }, packSizeText: "1L", servingSizeText: serving });
  assert.equal(productLights(rb, drink(0.25, 1, "250ml")).salt.colour, "green");
  assert.equal(productLights(rb, drink(0.31, 1, "250ml")).salt.colour, "amber");
  assert.equal(productLights(rb, drink(0.1, 10, "250ml")).sugars.colour, "red"); // 25 g in 250 ml is above 13.5 g
  assert.equal(productLights(rb, drink(0.1, 10, "150ml")).sugars.colour, "amber"); // 150 ml is not above 150 ml
  assert.equal(productLights(rb, drink(0.1, 10, null)).sugars.colour, "amber");
});

test("the shop's colour filter picks exactly the products with those label colours", () => {
  const rb = loadRuleBase();
  const products = dumpProducts();
  for (const n of NUTRIENTS) {
    for (const [band, colour] of Object.entries(BAND_COLOUR)) {
      const byFilter = products.filter((p) => matchesBands(rb, p, { [n]: band })).map((p) => p.id);
      const byLabel = products.filter((p) => productLights(rb, p)[n].colour === colour).map((p) => p.id);
      assert.deepEqual(byFilter, byLabel, `${n} ${band}`);
    }
  }
  const both = products.filter((p) => matchesBands(rb, p, { fat: "low", salt: "high" }));
  assert.ok(both.every((p) => productLights(rb, p).fat.colour === "green" && productLights(rb, p).salt.colour === "red"));
  assert.equal(products.filter((p) => matchesBands(rb, p, { fat: "all", sugars: "LOW" })).length, products.length);
});

test("traces name the rule", () => {
  const rb = loadRuleBase();
  assert.match(lightFor(rb, "sugars", 29, labelBasis("250g", "30g")).trace, /red, because 29 g is above 22.5 g per 100 g/);
  assert.match(lightFor(rb, "salt", 0.9, labelBasis("1kg", "500g")).trace, /a 500 g serving has 4.5 g, above 1.8 g per portion \(servings over 100 g\)/);
  assert.match(lightFor(rb, "sugars", 10.3, labelBasis("1L", "250ml")).trace, /per 100 ml.*UK criteria for drinks/);
  assert.equal(lightFor(rb, "fat", null, null).colour, null);
});

test("the rules table for the instructions shows the store's numbers", () => {
  const table = rulesTable(loadRuleBase());
  assert.match(table, /Sugars: green up to 5 g, amber up to 22.5 g, red above 22.5 g per 100 g/);
  assert.match(table, /Salt: .*more than 1.8 g/);
});
