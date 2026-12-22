// R3: check each reply. The first tests cover one product. The others cover
// several products, numbers computed in the turn, the cart.
import test from "node:test";
import assert from "node:assert/strict";
import { loadRuleBase, fmt } from "../assistant/rules.js";
import { productFacts } from "../assistant/facts.js";
import { replyFromFacts } from "../assistant/template.js";
import { checkReply, checkGrounded } from "../assistant/checker.js";
import { cartSummary } from "../assistant/cart.js";
import { dumpCatalogue } from "./helpers/dump.js";

const ruleBase = loadRuleBase();
const catalogue = dumpCatalogue();
const cake = productFacts(ruleBase, catalogue.byId.get(1332164072));
// A product that differs from the cake in sugars: green, with a value per 100 g.
const other = catalogue.products
  .map((p) => productFacts(ruleBase, p))
  .find((f) => f.lights.sugars.colour === "green" && f.per100.sugars > 1 && f.name.length > 6 && !/[().]/.test(f.name));

test("the facts template passes the checker for every product", () => {
  for (const p of catalogue.products) {
    const f = productFacts(ruleBase, p);
    const r = checkReply(replyFromFacts(f), f);
    assert.ok(r.ok, `reply for ${p.id}: ${r.problems.map((x) => x.reason).join(" ")}`);
  }
});

test("correct claims pass", () => {
  for (const reply of [
    "It is high in fat, high in saturated fat, high in sugars and medium in salt.",
    "Fat and sugars are red.",
    "Sugars are not green.",
    "A 30 g serving has 6.6 g of fat, 3.3 g of saturated fat, 8.7 g of sugar and 0.2 g of salt.",
    "One pack has 1074 kcal. Per 100 g it has 429 kcal.",
    "Sugars are red because 29 g is above 22.5 g per 100 g.",
  ]) assert.ok(checkReply(reply, cake).ok, reply);
});

test("wrong claims fail", () => {
  for (const reply of [
    "It is low in salt.",
    "Sugars are not red.",
    "It has 26 g of sugars per 100 g.",
    "It also has 6 g of protein per 100 g.",
    "One pack has 22 g of fat.",
    "It is high in calories.",
    "It has 4 g of sodium.",
    "It contains 12% of your reference intake of fat in one pack.",
  ]) assert.equal(checkReply(reply, cake).ok, false, reply);
});

test("a list about several products passes when each claim holds for the product it names", () => {
  assert.ok(other, "the dump has a product with green sugars");
  const reply = [
    `- ${cake.name}: sugars 29 g per 100 g, red.`,
    `- ${other.name}: sugars ${fmt(other.per100.sugars)} g per 100 g, green.`,
  ].join("\n");
  const r = checkGrounded(reply, { products: [cake, other], ruleBase });
  assert.ok(r.ok, JSON.stringify(r.problems));
  assert.equal(r.checked, 4);
});

test("a value of one product next to the name of another fails", () => {
  const reply = `- ${cake.name}: sugars ${fmt(other.per100.sugars)} g per 100 g, green.`;
  const r = checkGrounded(reply, { products: [cake, other], ruleBase });
  assert.equal(r.ok, false);
  assert.ok(r.problems.every((p) => p.product === cake.name));
  assert.equal(r.problems.length, 2);
});

test("a claim without a product name may hold for any product of the turn", () => {
  const r = checkGrounded(`One of them has ${fmt(other.per100.sugars)} g of sugars per 100 g.`, { products: [cake, other], ruleBase });
  assert.ok(r.ok, JSON.stringify(r.problems));
});

test("numbers that code computed in the turn pass, other numbers fail", () => {
  const numbers = [{ value: 1198, unit: "kcal" }, { value: 1358, unit: "kcal" }, { value: 79, unit: "%" }];
  assert.ok(checkGrounded("Your daily target is 1,198 to 1,358 kcal.", { numbers, ruleBase }).ok);
  assert.ok(checkGrounded("The pack is 79% of your daily maximum.", { numbers, ruleBase }).ok);
  const r = checkGrounded("Your daily target is about 1500 kcal.", { numbers, ruleBase });
  assert.equal(r.ok, false);
  assert.equal(r.problems[0].text, "1500 kcal");
});

test("colours of the cart are checked against the cart light", () => {
  const cart = cartSummary(ruleBase, catalogue, [{ productId: cake.id, quantity: 1 }]);
  assert.ok(checkGrounded("Your cart is red for sugars and amber for salt.", { cartLight: cart.cartLight, ruleBase }).ok);
  assert.equal(checkGrounded("Your cart is green for sugars.", { cartLight: cart.cartLight, ruleBase }).ok, false);
});

test("a colour applies to the list of nutrients right after it, not to later words", () => {
  const reply = "I put drinks with a green light for sugars on the list, lowest energy first.";
  assert.ok(checkGrounded(reply, { products: [other], ruleBase }).ok);
  assert.equal(checkGrounded(reply, { products: [cake], ruleBase }).ok, false);
  const r = checkReply("It is high in fat, saturated fat and sugars, and medium in salt.", cake);
  assert.ok(r.ok, JSON.stringify(r.problems));
  assert.equal(r.claims.filter((c) => c.kind === "colour").length, 4);
});

test("without facts, colour words are general talk about the label", () => {
  assert.ok(checkGrounded("Choose products that are green for sugars and salt.", { ruleBase }).ok);
});

test("values that the store does not have fail (R4)", () => {
  const r = checkGrounded("It has 6 g of protein per 100 g.", { products: [cake], ruleBase });
  assert.equal(r.ok, false);
  assert.match(r.problems[0].reason, /no protein value/);
});

test("thresholds pass after words such as above, reference intakes near their name", () => {
  assert.ok(checkGrounded("Sugars are red above 22.5 g per 100 g.", { ruleBase }).ok);
  assert.equal(checkGrounded("Sugars are red at 24 g per 100 g.", { ruleBase }).ok, false);
  assert.ok(checkGrounded("The reference intake for sugars is 90 g a day.", { ruleBase }).ok);
  assert.equal(checkGrounded("It has 90 g of sugars.", { ruleBase }).ok, false);
});
