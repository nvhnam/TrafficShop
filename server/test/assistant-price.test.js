import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createFileProvider } from "../catalogue/file-provider.js";
import { toListItem } from "../catalogue/db-rows.js";
import { setCatalogueLoader, getCatalogue, buildCatalogue } from "../assistant/catalogue.js";
import { loadRuleBase } from "../assistant/rules.js";
import { productFacts, factsForModel } from "../assistant/facts.js";
import { checkGrounded, checkReply } from "../assistant/checker.js";
import { cartSummary } from "../assistant/cart.js";
import { makeTools, computedNumbers } from "../assistant/tools.js";
import { buildInstructions } from "../assistant/context.js";
import { listRow } from "../routes/assistant-r.js";
import { dumpCatalogue } from "./helpers/dump.js";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sources = JSON.parse(fs.readFileSync(path.join(serverRoot, "config", "catalogue-sources.json"), "utf8"));
const provider = createFileProvider({ name: "tesco", entry: sources.sources.tesco, serverRoot });
const ruleBase = loadRuleBase();

const products = await provider.all();
const info = await provider.info();
setCatalogueLoader(async () => ({ products, info }));
const catalogue = await getCatalogue();
test.after(() => setCatalogueLoader(async () => ({ products, info })));

const priced = catalogue.products.filter((p) => p.price);
const product = priced[0];
const other = priced.find((p) => p.price.amount.toFixed(2) !== product.price.amount.toFixed(2) && p.price.currency === product.price.currency);
const facts = productFacts(ruleBase, product, { notInCatalogue: catalogue.notInCatalogue });
const amount = product.price.amount.toFixed(2);
const wrong = (product.price.amount + 7.77).toFixed(2);
const check = (reply, extra = {}) => checkGrounded(reply, { products: [facts], ruleBase, ...extra });

test("facts carry the price of the product", () => {
  assert.deepEqual(facts.price, { amount: product.price.amount, currency: product.price.currency });
  assert.deepEqual(factsForModel(facts).price, facts.price);
  const dump = dumpCatalogue();
  assert.equal(productFacts(ruleBase, dump.products[0]).price, null);
});

test("the not-in-catalogue list follows the loaded data", () => {
  assert.ok(!catalogue.notInCatalogue.includes("price"));
  assert.ok(!facts.notInCatalogue.includes("price"));
  assert.ok(dumpCatalogue().notInCatalogue.includes("price"));
  assert.ok(buildCatalogue([{ ...product, price: null }]).notInCatalogue.includes("price"));
  const text = buildInstructions({ ruleBase, catalogue, page: { type: "list" }, focus: null, targets: null, profile: null, loggedIn: false });
  assert.match(text, /for example protein, fibre, carbohydrate or sodium\)/);
  assert.match(text, /PRICES:/);
  const dumpText = buildInstructions({ ruleBase, catalogue: dumpCatalogue(), page: { type: "list" }, focus: null, targets: null, profile: null, loggedIn: false });
  assert.match(dumpText, /sodium or price\)/);
  assert.doesNotMatch(dumpText, /PRICES:/);
});

test("a quoted price passes and an invented price is flagged", () => {
  assert.equal(check(`${product.name} costs £${amount}.`).ok, true);
  assert.equal(check(`${product.name} costs ${amount} ${product.price.currency}.`).ok, true);
  assert.equal(check(`${product.name} costs ${product.price.currency} ${amount}.`).ok, true);
  const bad = check(`${product.name} costs £${wrong}.`);
  assert.equal(bad.ok, false);
  assert.equal(bad.problems[0].kind, "price");
  assert.equal(check(`${product.name} costs ${amount} USD.`).ok, false);
  if (other) assert.equal(check(`${product.name} costs £${other.price.amount.toFixed(2)}.`).ok, false);
});

test("a price with no product collected is flagged", () => {
  const r = checkGrounded(`It costs £${amount}.`, { products: [], ruleBase });
  assert.equal(r.ok, false);
  assert.equal(r.problems[0].kind, "price");
});

test("a computed cart total and a line total pass", () => {
  const summary = cartSummary(ruleBase, catalogue, [{ productId: product.id, quantity: 3 }]);
  const total = Math.round(product.price.amount * 3 * 100) / 100;
  assert.deepEqual(summary.totalPrice, [{ currency: product.price.currency, amount: total }]);
  assert.equal(summary.items[0].price.amount, product.price.amount);
  const turn = { targets: null, collected: { products: new Map(), cart: summary } };
  const numbers = computedNumbers(turn);
  assert.ok(numbers.some((n) => n.unit === "price" && n.value === total && n.currency === product.price.currency));
  assert.equal(checkGrounded(`The cart comes to £${total.toFixed(2)}.`, { products: [], numbers, ruleBase }).ok, true);
  assert.equal(checkGrounded(`The cart comes to £${(total + 1).toFixed(2)}.`, { products: [], numbers, ruleBase }).ok, false);
  assert.equal(cartSummary(ruleBase, catalogue, [{ productId: -5, quantity: 1 }]).linesNotInCatalogue, 1);
});

test("Vietnamese price words are read", () => {
  const vi = amount.replace(".", ",");
  assert.equal(check(`${product.name} giá ${vi} £.`, { lang: "vi" }).ok, true);
  assert.equal(check(`${product.name} giá £${vi}.`, { lang: "vi" }).ok, true);
  assert.equal(check(`${product.name} giá ${vi} GBP.`, { lang: "vi" }).ok, true);
  assert.equal(check(`${product.name} giá ${vi} bảng Anh.`, { lang: "vi" }).ok, true);
  assert.equal(check(`${product.name} giá ${wrong.replace(".", ",")} £.`, { lang: "vi" }).ok, false);
});

test("pounds, pence, US$ and dong are read", () => {
  const pence = Math.round(product.price.amount * 100);
  assert.equal(check(`${product.name} costs ${amount} pounds.`).ok, true);
  assert.equal(check(`${product.name} costs ${wrong} pounds.`).ok, false);
  assert.equal(check(`${product.name} costs ${pence}p.`).ok, true);
  assert.equal(check(`${product.name} costs ${pence} pence.`).ok, true);
  assert.equal(check(`${product.name} costs ${pence + 95}p.`).ok, false);
  assert.equal(check(`${product.name} costs US$${amount}.`).ok, false);
  assert.equal(check(`${product.name} costs ${amount} VND.`).ok, false);
  assert.equal(check(`${product.name} giá 70.000 đồng.`, { lang: "vi" }).ok, false);
  assert.equal(check(`${product.name} giá 70.000 ₫.`, { lang: "vi" }).ok, false);
  assert.equal(check(`${product.name} giá 70.000 VND.`, { lang: "vi" }).ok, false);
});

test("words that only look like prices are not price claims", () => {
  const text = "Each pack has 3 portions, about 34.9 g per 100 g, 2 per pack, and an mp3 player at 5 pm or 2 p.m.";
  const priceClaims = checkReply(text, facts).claims.filter((c) => c.kind === "price");
  assert.deepEqual(priceClaims, []);
  assert.deepEqual(check(text).problems.filter((p) => p.kind === "price"), []);
});

test("a price per 100 g is not read as a nutrient claim", () => {
  const r = check(`${product.name} costs £${amount} per 100 g.`);
  assert.deepEqual(r.problems.filter((p) => p.kind !== "price"), []);
  assert.equal(r.checked, 1);
});

test("the search hint of the profile is in the tool description", () => {
  const turn = { catalogue, ruleBase, targets: null, lang: "en", collected: { products: new Map(), steps: [], actions: [], found: null, cart: null }, loadCart: async () => [] };
  const tools = makeTools(turn);
  assert.ok(tools.find_products.inputSchema.shape.search.description.includes(sources.sources.tesco.profile.searchHint));
  const off = buildCatalogue(dumpCatalogue().products, { searchHint: sources.sources.openfood.profile.searchHint });
  const offTools = makeTools({ ...turn, catalogue: off });
  assert.ok(offTools.find_products.inputSchema.shape.search.description.includes("Most names are French"));
});

test("listRow has the keys of the shop list item", () => {
  assert.deepEqual(listRow(product), toListItem(product));
  assert.deepEqual(Object.keys(listRow(product)), Object.keys(toListItem(product)));
  assert.ok("price" in listRow(product));
});
