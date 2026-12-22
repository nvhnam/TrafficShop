// The action records of the shop assistant (assistant/log.js): what a record
// holds, that it never holds message text, and that a missing table only
// leaves the console line.
import test from "node:test";
import assert from "node:assert/strict";
import { turnRecord, targetsRecordOf, cartRecordOf, writeRecord, summaryLine, resetLogState } from "../assistant/log.js";

const out = {
  lang: "en",
  reply: "SECRET REPLY TEXT",
  source: "model",
  model: "m1",
  modelFailures: [],
  targets: { ok: true, policy: "activity", goal: "loseWeight", activity: "light", bmr: 1500, need: 2063, min: 1600, max: 1800, trace: ["x"] },
  actions: [{ type: "show_products", text: "t", texts: { en: "Cereals, no red light.", vi: "v" }, total: 2, query: { group: "Cereals and potatoes" }, products: [{ product_id: 7 }, { product_id: 9 }] }],
  focus: null,
  check: { ok: true, drafts: 1, problems: [] },
  tools: [{ tool: "find_products", input: { foodGroup: "Cereals and potatoes", noRedFor: ["fat"] } }],
  ms: 1234,
};
const log = {
  steps: out.tools,
  actions: [
    { type: "show_products", texts: { en: "First list." }, total: 3, query: { group: "Beverages" }, productIds: [1, 2, 3] },
    { type: "show_products", texts: { en: "Cereals, no red light." }, total: 2, query: { group: "Cereals and potatoes" }, productIds: [7, 9] },
  ],
};
const profile = { age: 22, gender: "male", height: 175, weight: 70, goal: "loseWeight", activity: "light" };

test("a turn record holds what a replay needs and no message text", () => {
  const r = turnRecord({ userId: 5, page: { type: "list" }, profile, out, log, rulesVersion: "v1" });
  assert.equal(r.endpoint, "assistant");
  assert.equal(r.userId, 5);
  assert.equal(r.rulesVersion, "v1");
  assert.deepEqual(r.entry.profile, profile);
  assert.deepEqual(r.entry.targets, { ok: true, policy: "activity", goal: "loseWeight", activity: "light", bmr: 1500, need: 2063, min: 1600, max: 1800 });
  assert.deepEqual(r.entry.tools, out.tools);
  assert.deepEqual(r.entry.lists.map((l) => l.productIds), [[1, 2, 3], [7, 9]]);
  assert.deepEqual(r.entry.shownOnPage.productIds, [7, 9]);
  assert.equal(r.entry.shownOnPage.text, "Cereals, no red light.");
  assert.ok(!JSON.stringify(r).includes("SECRET REPLY TEXT"));
});

test("targets and cart records", () => {
  const t = targetsRecordOf({ profile, targets: out.targets, lang: "vi", rulesVersion: "v1" });
  assert.equal(t.endpoint, "targets");
  assert.equal(t.lang, "vi");
  assert.equal(t.entry.targets.max, 1800);
  const summary = {
    items: [{ productId: 7, quantity: 2, name: "x" }],
    energyOfPacksKcal: 900,
    cartLight: { nutrients: { fat: { colour: "amber" }, salt: { colour: "green" } } },
  };
  const c = cartRecordOf({ userId: 5, profile: null, targets: null, summary, rulesVersion: "v1" });
  assert.deepEqual(c.entry.items, [{ productId: 7, quantity: 2 }]);
  assert.deepEqual(c.entry.cartLight, { fat: "amber", salt: "green" });
});

test("the console line leaves out the profile values", () => {
  const line = JSON.stringify(summaryLine(turnRecord({ userId: 5, page: { type: "list" }, profile, out, log, rulesVersion: "v1" })));
  assert.ok(!line.includes('"weight"') && !line.includes("175"));
  assert.match(line, /"tools":\["find_products"\]/);
});

const quiet = () => {
  const lines = { log: [], warn: [] };
  return { lines, console: { log: (x) => lines.log.push(x), warn: (...x) => lines.warn.push(x.join(" ")) } };
};

test("a record is inserted into assistant_log", async () => {
  resetLogState();
  const calls = [];
  const db = { query: async (sql, params) => calls.push({ sql, params }) };
  const { console } = quiet();
  const r = turnRecord({ userId: null, page: { type: "product", productId: 9 }, profile: null, out, log, rulesVersion: "v1" });
  assert.equal(await writeRecord(r, { db, console }), true);
  assert.match(calls[0].sql, /^INSERT INTO assistant_log/);
  assert.deepEqual(calls[0].params.slice(0, 6), ["assistant", null, "product", 9, "en", "v1"]);
  assert.deepEqual(JSON.parse(calls[0].params[6]), r.entry);
});

test("without the table, the server warns once and keeps the console line", async () => {
  resetLogState();
  let tries = 0;
  const db = { query: async () => { tries++; const e = new Error("no table"); e.code = "ER_NO_SUCH_TABLE"; throw e; } };
  const { lines, console } = quiet();
  const r = targetsRecordOf({ profile, targets: out.targets });
  assert.equal(await writeRecord(r, { db, console }), false);
  assert.equal(await writeRecord(r, { db, console }), false);
  assert.equal(tries, 1);
  assert.equal(lines.warn.length, 1);
  assert.equal(lines.log.length, 2);
  resetLogState();
});
