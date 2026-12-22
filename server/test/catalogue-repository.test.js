import test from "node:test";
import assert from "node:assert/strict";
import { toProduct } from "../assistant/catalogue.js";
import {
  fromDbRow,
  toListItem,
  toProductRow,
  toNutrientRow,
  toCategoryRow,
  buildCartView,
} from "../catalogue/db-rows.js";
import { getRepository, activeSource, resetRepositoryForTests, onCatalogueInvalidate } from "../catalogue/index.js";
import { dumpProducts } from "./helpers/dump.js";

const asRow = (p) => ({
  product_id: p.id,
  product_name: p.name,
  brand: p.brand,
  origin: p.origin,
  img: p.img,
  img_small: `small-${p.id}`,
  ingredients: `ingredients ${p.id}`,
  pack_size: p.packSizeText,
  serving_size: p.servingSizeText,
  energy: p.per100.energyKj,
  calories: p.per100.energyKcal,
  fat: p.per100.fat,
  saturates: p.per100.saturates,
  sugars: p.per100.sugars,
  salt: p.per100.salt,
  level_0: p.group,
});

const sample = () => dumpProducts().slice(0, 25);

test("fromDbRow extends the assistant toProduct", () => {
  for (const p of sample()) {
    const row = asRow(p);
    const canonical = fromDbRow(row);
    assert.deepEqual(canonical, {
      ...toProduct(row),
      imgSmall: `small-${p.id}`,
      ingredients: `ingredients ${p.id}`,
      price: null,
    });
  }
});

test("row mappers keep the key sets of the database rows and add price", () => {
  const p = fromDbRow(asRow(sample()[0]));
  assert.deepEqual(Object.keys(toListItem(p)).sort(), ["img", "nutrients", "price", "product_id", "product_name"]);
  assert.deepEqual(Object.keys(toListItem(p).nutrients).sort(), [
    "calories",
    "energy",
    "fat",
    "pack_size",
    "salt",
    "saturates",
    "serving_size",
    "sugars",
  ]);
  assert.deepEqual(Object.keys(toProductRow(p)).sort(), [
    "brand",
    "img",
    "img_small",
    "ingredients",
    "origin",
    "price",
    "product_id",
    "product_name",
  ]);
  assert.deepEqual(Object.keys(toNutrientRow(p)).sort(), [
    "calories",
    "energy",
    "fat",
    "pack_size",
    "price",
    "product_id",
    "salt",
    "saturates",
    "serving_size",
    "sugars",
  ]);
  assert.deepEqual(toCategoryRow(p), { product_id: p.id, level_0: p.group });
  assert.equal(toListItem(p).price, null);
});

test("row mappers carry the price without the observation date", () => {
  const p = { ...fromDbRow(asRow(sample()[0])), price: { amount: 1.5, currency: "GBP", observedAt: "2022-12-19" } };
  assert.deepEqual(toListItem(p).price, { amount: 1.5, currency: "GBP" });
  assert.deepEqual(toProductRow(p).price, { amount: 1.5, currency: "GBP" });
  assert.deepEqual(toNutrientRow(p).price, { amount: 1.5, currency: "GBP" });
});

const fakeFactory = (label) => (args) => ({ label, args, info: async () => ({ source: args.name }) });
const config = {
  default: "alpha",
  sources: {
    alpha: { provider: "one", profile: {} },
    beta: { provider: "two", profile: {} },
    gamma: { provider: "missing", profile: {} },
  },
};

const withEnv = async (value, fn) => {
  const saved = process.env.CATALOGUE_SOURCE;
  if (value === undefined) delete process.env.CATALOGUE_SOURCE;
  else process.env.CATALOGUE_SOURCE = value;
  try {
    return await fn();
  } finally {
    if (saved === undefined) delete process.env.CATALOGUE_SOURCE;
    else process.env.CATALOGUE_SOURCE = saved;
    resetRepositoryForTests();
  }
};

const providers = { one: async () => fakeFactory("one"), two: async () => fakeFactory("two") };

test("getRepository uses the default source without the env var", async () => {
  await withEnv(undefined, async () => {
    resetRepositoryForTests({ providers, config });
    assert.equal(activeSource(), "alpha");
    const repo = await getRepository();
    assert.equal(repo.label, "one");
    assert.equal(repo.args.name, "alpha");
    assert.equal(await getRepository(), repo);
  });
});

test("getRepository reads CATALOGUE_SOURCE trimmed and lowercased", async () => {
  await withEnv("  BETA ", async () => {
    resetRepositoryForTests({ providers, config });
    assert.equal(activeSource(), "beta");
    assert.equal((await getRepository()).label, "two");
  });
});

test("an unknown source names the known sources", async () => {
  await withEnv("nope", async () => {
    resetRepositoryForTests({ providers, config });
    await assert.rejects(() => getRepository(), /Unknown catalogue source "nope".*alpha, beta, gamma/);
  });
});

test("an unknown provider fails only when its source is selected", async () => {
  await withEnv("gamma", async () => {
    resetRepositoryForTests({ providers, config });
    await assert.rejects(() => getRepository(), /unknown provider "missing"/);
  });
  await withEnv("alpha", async () => {
    resetRepositoryForTests({ providers, config });
    assert.equal((await getRepository()).label, "one");
  });
});

test("invalidate notifies the listeners and still reaches the provider", async () => {
  let providerCalls = 0;
  const stub = { one: async () => () => ({ label: "one", info: async () => ({}), invalidate: () => { providerCalls += 1; } }) };
  await withEnv(undefined, async () => {
    resetRepositoryForTests({ providers: stub, config });
    let heard = 0;
    const off = onCatalogueInvalidate(() => { heard += 1; });
    const repo = await getRepository();
    repo.invalidate();
    assert.equal(providerCalls, 1);
    assert.equal(heard, 1);
    off();
    repo.invalidate();
    assert.equal(providerCalls, 2);
    assert.equal(heard, 1);
  });
});

const product = (id, calories, price) => ({
  ...fromDbRow({
    product_id: id,
    product_name: `P${id}`,
    brand: "B",
    img: "i",
    img_small: "s",
    ingredients: "x",
    pack_size: "100g",
    serving_size: null,
    energy: calories * 4.184,
    calories,
    fat: 1,
    saturates: 0.5,
    sugars: 2,
    salt: 0.1,
    level_0: "Others",
  }),
  price,
});

test("buildCartView skips unknown products and totals prices per currency", () => {
  const products = new Map([
    [1, product(1, 100, { amount: 1.1, currency: "GBP", observedAt: "x" })],
    [2, product(2, 50, { amount: 0.1, currency: "GBP", observedAt: "x" })],
    [3, product(3, 10, { amount: 2, currency: "EUR", observedAt: "x" })],
    [4, product(4, 10, null)],
  ]);
  const lines = [
    { product_id: 1, quantity: 3 },
    { product_id: 2, quantity: 3 },
    { product_id: 3, quantity: 1 },
    { product_id: 4, quantity: 2 },
    { product_id: 99, quantity: 5 },
  ];
  const view = buildCartView(lines, products);
  assert.equal(view.cartItems.length, 4);
  assert.deepEqual(view.totalPrice, [
    { currency: "GBP", amount: 3.6 },
    { currency: "EUR", amount: 2 },
  ]);
  assert.equal(view.totalNutrition.calories, 100 * 3 + 50 * 3 + 10 + 20);
  assert.equal(view.cartItems[0].caloriesPerProduct, 300);
  assert.equal(view.cartItems[0].quantity, 3);
  assert.deepEqual(view.cartItems[0].price, { amount: 1.1, currency: "GBP" });
  assert.equal(view.cartItems[3].price, null);
});

test("buildCartView of nothing is empty with no prices", () => {
  const view = buildCartView([{ product_id: 7, quantity: 1 }], new Map());
  assert.deepEqual(view.cartItems, []);
  assert.deepEqual(view.totalPrice, []);
  assert.equal(view.totalNutrition.energy, 0);
});
