import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCsv } from "../catalogue/lib/csv.js";
import { parsePythonPairs } from "../catalogue/lib/pyliteral.js";
import { normaliseSize, parseSize } from "../catalogue/lib/sizes.js";
import { GROUPS, validateProduct } from "../catalogue/canonical.js";
import { parseTesco } from "../catalogue/sources/tesco.js";
import { getAdapter } from "../catalogue/sources/index.js";
import { createMemoryQuery } from "../catalogue/memory-query.js";
import { createFileProvider } from "../catalogue/file-provider.js";
import { loadRuleBase, matchesBands } from "../assistant/rules.js";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(fs.readFileSync(path.join(serverRoot, "catalogue/sources/tesco.config.json"), "utf8"));
const csvText = fs.readFileSync(path.join(serverRoot, "data/tesco_groceries_dataset.csv"), "utf8");
const parsed = parseTesco(csvText, config);

const sampleRow = (over) => ({
  name: "Sample Food 200G",
  sku: "1",
  price: "1.5",
  currency: "GBP",
  brand: "SAMPLE",
  breadcrumbs: "Food Cupboard~Cereals~Muesli",
  images: "https://x/a.jpg~https://x/b.jpg",
  pack_size: "Pack size: 200G",
  ingredients: "",
  product_origin: "",
  serving_size: "",
  nutrition: "[{'Energy': '1000kJ / 239kcal'}, {'Fat': '1g'}, {'Saturates': '0.5g'}, {'Sugars': '<0.5g'}, {'Salt': '0.1g'}]",
  scraped_at: "12/19/22",
  ...over,
});
const csvOf = (rows) => {
  const columns = Object.keys(sampleRow({}));
  const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
  return [columns.join(","), ...rows.map((row) => columns.map((column) => quote(row[column])).join(","))].join("\n");
};
const parseOne = (over) => parseTesco(csvOf([sampleRow(over)]), config);

test("a file without required columns is refused with their names", () => {
  const text = csvOf([sampleRow({})]).split("\n");
  const header = text[0].split(",").filter((c) => c !== "price" && c !== "sku").join(",");
  assert.throws(() => parseTesco([header, ...text.slice(1)].join("\n"), config), /tesco catalogue: missing column\(s\) sku, price$/);
  assert.throws(() => parseTesco("name,sku\nA,1", config), /missing column\(s\) price, currency/);
});

test("csv: quotes, escaped quotes, newlines in quotes, CRLF, BOM", () => {
  const rows = parseCsv('\uFEFFa,b,c\r\n1,"x, y","say ""hi"""\r\n2,"line1\nline2",\r\n');
  assert.deepEqual(rows, [
    { a: "1", b: "x, y", c: 'say "hi"' },
    { a: "2", b: "line1\nline2", c: "" },
  ]);
});

test("csv: last row without newline, empty input", () => {
  assert.deepEqual(parseCsv("a,b\n1,2"), [{ a: "1", b: "2" }]);
  assert.deepEqual(parseCsv(""), []);
});

test("pyliteral: both quote styles, escapes, empty list", () => {
  const text = `[{'Energy - kJ': '1145kJ'}, {" - kcal": "274kcal"}, {"** When microwaved 400g weighs 392g.": '-'}, {'It\\'s': 'a\\\\b'}]`;
  assert.deepEqual(parsePythonPairs(text), [
    ["Energy - kJ", "1145kJ"],
    [" - kcal", "274kcal"],
    ["** When microwaved 400g weighs 392g.", "-"],
    ["It's", "a\\b"],
  ]);
  assert.deepEqual(parsePythonPairs("[]"), []);
  assert.throws(() => parsePythonPairs("not a list"));
});

test("sizes: normalisation", () => {
  const cases = [
    ["Pack size: 266G", "266g"],
    ["1420ML", "1420ml"],
    ["4X355ml", "1420ml"],
    ["4 x 355 ml", "1420ml"],
    ["33cl", "330ml"],
    ["75CL", "750ml"],
    ["1.5L", "1.5l"],
    ["2Kg", "2kg"],
    ["", null],
    ["each", null],
    ["4 pack", null],
    [null, null],
  ];
  for (const [input, expected] of cases) assert.equal(normaliseSize(input), expected, String(input));
  assert.deepEqual(parseSize("1.5L"), { value: 1.5, unit: "l" });
});

test("nutrients: combined kJ/kcal cell, separate kcal row, less-than values", () => {
  const combined = parseOne({});
  assert.equal(combined.products[0].per100.energyKj, 1000);
  assert.equal(combined.products[0].per100.energyKcal, 239);
  assert.equal(combined.products[0].per100.sugars, 0.5);

  const split = parseOne({ nutrition: "[{'Energy (kJ/(kcal)': '1658kJ'}, {'-': '395kcal'}, {'Fat ': '15g'}, {'- of which Saturates ': '2.0g'}, {'Sugars': '3g'}, {'Salt ': '0.72g'}]" });
  assert.equal(split.products[0].per100.energyKj, 1658);
  assert.equal(split.products[0].per100.energyKcal, 395);
  assert.equal(split.products[0].per100.saturates, 2);

  const kcalOnly = parseOne({ nutrition: "[{'Energy - kcal': '100kcal'}, {'Fat - Total': '1g'}, {'Fat - Saturated': '0.1g'}, {'of which sugar(s)': '2g'}, {'Salt': '0.3 g'}]" });
  assert.equal(kcalOnly.products[0].per100.energyKj, 418.4);
  assert.equal(kcalOnly.products[0].per100.fat, 1);
  assert.equal(kcalOnly.products[0].per100.saturates, 0.1);

  const commaDecimal = parseOne({ nutrition: "[{'Energy': '100kJ'}, {'Fat': '1,5g'}, {'Saturates': '0g'}, {'Sugars': '1g'}, {'Salt': '0,01 g'}]" });
  assert.equal(commaDecimal.products[0].per100.fat, 1.5);
  assert.equal(commaDecimal.products[0].per100.salt, 0.01);
});

test("nutrients: fat does not read saturated fat, missing values reject", () => {
  const noFat = parseOne({ nutrition: "[{'Energy': '100kJ'}, {'Fat - Saturated': '1g'}, {'Sugars': '1g'}, {'Salt': '1g'}]" });
  assert.equal(noFat.products.length, 0);
  assert.equal(noFat.rejected[0].reason, "missing:fat");
  const noEnergy = parseOne({ nutrition: "[{'Fat': '1g'}, {'Saturates': '0g'}, {'Sugars': '1g'}, {'Salt': '1g'}]" });
  assert.equal(noEnergy.rejected[0].reason, "missing:energy");
});

test("cleaning: department, prepared basis, duplicates, serving, price", () => {
  const outside = parseOne({ breadcrumbs: "Pets~Dog Food~Tins" });
  assert.equal(outside.rejected[0].reason, "department");

  const prepared = parseOne({ nutrition: "[{'Energy': '100kJ'}, {'Fat': '1g'}, {'Saturates': '0g'}, {'Sugars': '1g'}, {'Salt': '1g'}, {'** When microwaved 400g weighs 392g.': '-'}]" });
  assert.equal(prepared.rejected[0].reason, "prepared-basis");

  const asSold = parseOne({ nutrition: "[{'Energy': '100kJ'}, {'Fat': '1g'}, {'Saturates': '0g'}, {'Sugars': '1g'}, {'Salt': '1g'}, {'As sold': '-'}]" });
  assert.equal(asSold.products.length, 1);

  const duplicate = parseTesco(csvOf([sampleRow({}), sampleRow({ name: "Other" })]), config);
  assert.equal(duplicate.products.length, 1);
  assert.equal(duplicate.rejected[0].reason, "duplicate");

  assert.equal(parseOne({ serving_size: "4 Servings" }).products[0].servingSizeText, "50g");
  assert.equal(parseOne({ serving_size: "This pack contains 4 portions" }).products[0].servingSizeText, "50g");
  assert.equal(parseOne({ serving_size: "30g" }).products[0].servingSizeText, "30g");
  assert.equal(parseOne({ serving_size: "" }).products[0].servingSizeText, null);
  assert.equal(parseOne({ serving_size: "2 Servings", pack_size: "" }).products[0].servingSizeText, null);
  assert.equal(parseOne({ pack_size: "1.5L", serving_size: "3 Servings" }).products[0].servingSizeText, "500ml");

  assert.equal(parseOne({ price: "" }).products[0].price, null);
  assert.deepEqual(parseOne({}).products[0].price, { amount: 1.5, currency: "GBP", observedAt: "2022-12-19" });
  assert.equal(parseOne({ product_origin: "UK" }).products[0].origin, "UK");
  assert.equal(parseOne({}).products[0].img, "https://x/a.jpg");
});

test("grouping: aisle map, department map, default with unmapped record", () => {
  assert.equal(parseOne({}).products[0].group, "Cereals and potatoes");
  assert.equal(parseOne({ breadcrumbs: "Drinks~Wine~Red" }).products[0].group, "Beverages");
  const other = parseOne({ breadcrumbs: "Bakery~Mystery Aisle" });
  assert.equal(other.products[0].group, "Others");
  assert.deepEqual(other.summary.unmappedAisles, { "Bakery~Mystery Aisle": 1 });
  const override = parseTesco(csvOf([sampleRow({})]), { ...config, skuGroups: { 1: "Salty snacks" } });
  assert.equal(override.products[0].group, "Salty snacks");
});

test("images: first link by default, per-product override, empty when none fits", () => {
  assert.equal(parseOne({}).products[0].img, "https://x/a.jpg");
  const withImages = (skuImages) => parseTesco(csvOf([sampleRow({})]), { ...config, skuImages }).products[0];
  assert.equal(withImages({ 1: "https://y/c.jpg" }).img, "https://y/c.jpg");
  assert.equal(withImages({ 1: "https://y/c.jpg" }).imgSmall, "https://y/c.jpg");
  assert.equal(withImages({ 1: "" }).img, "");
  const ids = new Set(parsed.products.map((p) => String(p.id)));
  assert.deepEqual(Object.keys(config.skuImages).filter((sku) => !ids.has(sku)), []);
});

test("real csv: counts, validity, groups, nutrients", () => {
  const { products, summary } = parsed;
  assert.ok(products.length >= 140 && products.length <= 165, `kept ${products.length}`);
  assert.equal(summary.kept, products.length);
  assert.equal(summary.rows, 333);
  for (const product of products) {
    assert.deepEqual(validateProduct(product), [], product.name);
    assert.ok(GROUPS.includes(product.group));
    for (const field of ["fat", "saturates", "sugars", "salt"]) assert.equal(typeof product.per100[field], "number");
  }
  assert.equal(new Set(products.map((product) => product.id)).size, products.length);
  const rejectedDepartments = parsed.rejected.filter((item) => item.reason === "department").length;
  assert.equal(rejectedDepartments, 141);
  assert.ok(parsed.rejected.some((item) => item.reason === "prepared-basis"));
});

test("real csv: Birds Eye Crispy Pancakes", () => {
  const product = parsed.products.find((item) => item.id === 305829059);
  assert.equal(product.packSizeText, "266g");
  assert.equal(product.servingSizeText, "66.5g");
  assert.equal(product.per100.salt, 0.72);
  assert.deepEqual(product.price, { amount: 2.2, currency: "GBP", observedAt: "2022-12-19" });
});

test("validateProduct reports problems", () => {
  const good = parsed.products[0];
  assert.ok(validateProduct({ ...good, group: "Nope" }).length > 0);
  assert.ok(validateProduct({ ...good, packSizeText: "266 G" }).length > 0);
  assert.ok(validateProduct({ ...good, per100: { ...good.per100, fat: null } }).length > 0);
  assert.equal(validateProduct({ ...good, per100: { ...good.per100, fat: null } }, { allowNullNutrients: true }).length, 0);
  assert.ok(validateProduct({ ...good, price: { amount: 0, currency: "GBP", observedAt: "2022-12-19" } }).length > 0);
});

test("adapter registry", () => {
  assert.equal(typeof getAdapter("tesco").parse, "function");
  assert.throws(() => getAdapter("missing"));
});

test("memory query: group filter, paging, ordering, ids", () => {
  const query = createMemoryQuery(parsed.products);
  const all = query.list({});
  assert.equal(all.total, parsed.products.length);
  assert.equal(all.items.length, parsed.products.length);
  assert.deepEqual(
    all.items.map((item) => item.id),
    [...all.items.map((item) => item.id)].sort((a, b) => a - b)
  );
  for (const none of ["All", "Category", "", undefined]) assert.equal(query.list({ group: none }).total, all.total);

  const upper = query.list({ group: "SUGARY SNACKS" });
  assert.ok(upper.total > 0);
  assert.deepEqual(upper, query.list({ group: "sugary snacks" }));
  assert.ok(upper.items.every((item) => item.group === "Sugary snacks"));
  assert.equal(query.list({ group: "All", literalGroup: true }).total, 0);
  assert.equal(query.list({ group: "nothing" }).total, 0);

  const pageOne = query.list({ page: "1", limit: "10" });
  const pageTwo = query.list({ page: "2", limit: "10" });
  assert.equal(pageOne.items.length, 10);
  assert.equal(pageOne.total, all.total);
  assert.deepEqual(pageTwo.items.map((item) => item.id), all.items.slice(10, 20).map((item) => item.id));
  assert.equal(query.list({ page: "abc", limit: "10" }).items[0].id, all.items[0].id);
  assert.equal(query.list({ page: "999", limit: "10" }).items.length, 0);

  const first = all.items[0];
  assert.equal(query.byId(String(first.id)), first);
  assert.equal(query.byId("x"), null);
  assert.equal(query.byId(1), null);
  const found = query.byIds([first.id, "1", String(all.items[1].id)]);
  assert.deepEqual([...found.keys()], [first.id, all.items[1].id]);
  assert.deepEqual(query.groups(), [...new Set(parsed.products.map((item) => item.group))].sort((a, b) => a.localeCompare(b, "en")));
});

test("memory query: colour bands agree with the label rules", () => {
  const query = createMemoryQuery(parsed.products);
  const base = loadRuleBase();
  for (const band of ["low", "medium", "high"]) {
    for (const nutrient of ["fat", "saturates", "sugars", "salt"]) {
      const bands = { [nutrient]: band };
      const expected = parsed.products.filter((product) => matchesBands(base, product, bands)).map((product) => product.id).sort((a, b) => a - b);
      assert.deepEqual(query.list({ bands }).items.map((item) => item.id), expected);
      assert.equal(query.list({ bands }).total, expected.length);
    }
  }
  const combined = { fat: "low", salt: "low", sugars: "all", saturates: "bogus" };
  const expectedCombined = parsed.products.filter((product) => matchesBands(base, product, { fat: "low", salt: "low" })).map((product) => product.id).sort((a, b) => a - b);
  assert.deepEqual(query.list({ bands: combined }).items.map((item) => item.id), expectedCombined);
  assert.equal(query.list({ bands: { fat: ["low"] } }).total, parsed.products.length);
});

test("file provider: lazy single load, info, retry after failure", async () => {
  const entry = {
    provider: "file",
    adapter: "tesco",
    data: "data/tesco_groceries_dataset.csv",
    adapterConfig: "catalogue/sources/tesco.config.json",
    profile: { label: "Tesco UK", currency: "GBP", nameLanguage: "en", searchHint: "hint" },
  };
  const provider = createFileProvider({ name: "tesco", entry, serverRoot });
  const info = await provider.info();
  assert.deepEqual(info, {
    source: "tesco",
    label: "Tesco UK",
    provider: "file",
    currency: "GBP",
    nameLanguage: "en",
    searchHint: "hint",
    hasPrices: true,
    readOnly: true,
    productCount: parsed.products.length,
  });
  assert.equal((await provider.all()).length, parsed.products.length);
  assert.equal((await provider.byId(305829059)).name, parsed.products.find((item) => item.id === 305829059).name);
  assert.equal((await provider.list({ group: "Beverages", page: 1, limit: 5 })).items.length, 5);
  assert.ok((await provider.groups()).includes("Beverages"));

  const broken = createFileProvider({ name: "x", entry: { ...entry, data: "data/missing.csv" }, serverRoot });
  await assert.rejects(() => broken.all());
  await assert.rejects(() => broken.all());
  broken.invalidate();
});
