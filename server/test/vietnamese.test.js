// The assistant in Vietnamese (lang "vi"): the replies built from the facts,
// the reply checker's Vietnamese words, and one turn with a mock model.
import test from "node:test";
import assert from "node:assert/strict";
import { MockLanguageModelV4 } from "ai/test";
import { setModelFactory } from "../assistant/models.js";
import { answer, parseInput } from "../routes/assistant-r.js";
import { loadRuleBase, fmt } from "../assistant/rules.js";
import { productFacts } from "../assistant/facts.js";
import { replyFromFacts, listReply, cartReply, targetsReply } from "../assistant/template.js";
import { checkReply, checkGrounded } from "../assistant/checker.js";
import { cartSummary } from "../assistant/cart.js";
import { findProducts, describeQuery } from "../assistant/filters.js";
import { dailyTargets } from "../assistant/targets.js";
import { computedNumbers } from "../assistant/tools.js";
import { groupName, normalizeLang } from "../assistant/i18n.js";
import { dumpCatalogue } from "./helpers/dump.js";

const ruleBase = loadRuleBase();
const catalogue = dumpCatalogue();
const cake = productFacts(ruleBase, catalogue.byId.get(1332164072)); // sugars 29 g per 100 g, red; salt amber
const profile = { age: 24, gender: "male", height: 170, weight: 65, goal: "loseWeight" };
const vi = { lang: "vi" };

test("the Vietnamese facts template passes the checker for every product", () => {
  for (const p of catalogue.products) {
    const f = productFacts(ruleBase, p);
    const r = checkReply(replyFromFacts(f, "vi"), f, vi);
    assert.ok(r.ok, `reply for ${p.id}: ${r.problems.map((x) => x.reason).join(" ")}`);
  }
});

test("the Vietnamese template names the colours and the values", () => {
  const reply = replyFromFacts(cake, "vi");
  assert.match(reply, /^Marbré goût chocolat \(Đồ ăn vặt ngọt\)\. Giá trị trên 100 g/);
  assert.match(reply, /- Đường: 29 g, đỏ \(trên 22\.5 g\)\./);
  assert.match(reply, /- Muối: 0\.74 g, vàng \(trên 0\.3 g, không quá 1\.5 g\)\./);
  assert.match(reply, /Một gói 250 g có 1074 kcal\./);
});

test("correct Vietnamese claims pass", () => {
  for (const reply of [
    "Chất béo và đường ở mức đỏ.",
    "Sản phẩm có chất béo, chất béo bão hòa và đường ở mức đỏ, muối ở mức vàng.",
    "Đèn đỏ cho chất béo, chất béo bão hòa và đường.",
    "Đường không ở mức xanh.",
    "Đường 29 g trên 100 g: đỏ, vì 29 g vượt quá 22.5 g trên 100 g.",
    "Đường 29 g trên 100 g: đỏ, vì 29 g cao hơn ngưỡng đỏ 22.5 g.",
    "Một khẩu phần 30 g có 6.6 g chất béo, 3.3 g chất béo bão hòa, 8.7 g đường và 0.2 g muối.",
    "Một gói có 1074 kcal. Trên 100 g có 429 kcal.",
  ]) {
    const r = checkReply(reply, cake, vi);
    assert.ok(r.ok, `${reply} ${JSON.stringify(r.problems.map((p) => p.reason))}`);
  }
});

test("wrong Vietnamese claims fail", () => {
  for (const reply of [
    "Muối ở mức xanh.",
    "Lượng muối thấp.",
    "Đường không đỏ.",
    "Đèn xanh cho đường.",
    "Nó có 26 g đường trên 100 g.",
    "Nó có 6 g chất đạm trên 100 g.",
    "Một gói có 22 g chất béo.",
    "Nó có 4 g natri.",
    "Một gói có 1500 kcal.",
  ]) assert.equal(checkReply(reply, cake, vi).ok, false, reply);
});

test("a comma for decimals and a dot for thousands are read both ways", () => {
  assert.ok(checkReply("Muối 0,74 g trên 100 g.", cake, vi).ok);
  assert.ok(checkReply("Cả gói có 1.074 kcal.", cake, vi).ok);
  assert.equal(checkReply("Cả gói có 1.500 kcal.", cake, vi).ok, false);
});

test("everyday words that are not label colours are not checked", () => {
  for (const reply of [
    "Sắp xếp theo năng lượng từ thấp đến cao.",
    "Một sản phẩm vị trà xanh, ít đường hơn.",
    "Chọn món có năng lượng thấp hơn.",
    "Chiều cao của bạn là 170 cm.",
    "Món này có đèn đỏ cho đường và năng lượng thấp.",
  ]) {
    const r = checkGrounded(reply, { products: [cake], ruleBase, lang: "vi" });
    assert.ok(r.ok, `${reply} ${JSON.stringify(r.problems)}`);
  }
});

test("Vietnamese list, cart and target replies pass the checker", () => {
  const found = findProducts(ruleBase, catalogue, { foodGroup: "Beverages", greenOnlyFor: ["sugars"], sortBy: "energy" }, "vi");
  assert.equal(found.text, "Đồ uống, đèn xanh cho đường, sắp xếp theo năng lượng trên 100 g, từ thấp đến cao.");
  assert.equal(found.texts.en, "Beverages, green light for sugars, sorted by energy per 100 g, lowest first.");
  assert.match(found.message, /^Có \d+ trong số 302 sản phẩm phù hợp: Đồ uống/);
  assert.ok(checkGrounded(listReply(found, "vi"), { products: found.top, ruleBase, lang: "vi" }).ok);

  const targets = dailyTargets(profile, "activity", "vi");
  const items = [{ productId: cake.id, quantity: 2 }];
  const cart = cartSummary(ruleBase, catalogue, items, targets, "vi");
  const turn = { targets, collected: { products: new Map(), cart } };
  const cartCheck = checkGrounded(cartReply(cart, "vi"), { cartLight: cart.cartLight, numbers: computedNumbers(turn), ruleBase, lang: "vi" });
  assert.ok(cartCheck.ok, JSON.stringify(cartCheck.problems));
  const noCart = { targets, collected: { products: new Map(), cart: null } };
  assert.ok(checkGrounded(targetsReply(targets, "vi"), { numbers: computedNumbers(noCart), ruleBase, lang: "vi" }).ok);
});

test("the Vietnamese targets have the numbers of the English ones", () => {
  const en = dailyTargets(profile, "activity", "en");
  const viT = dailyTargets(profile, "activity", "vi");
  for (const k of ["bmr", "need", "min", "max", "goal", "activity"]) assert.equal(viT[k], en[k], k);
  assert.equal(viT.goalLabel, "Giảm cân");
  assert.match(viT.trace[0], /= 1598 kcal mỗi ngày \(Mifflin-St Jeor\)\./);
  assert.match(viT.trace.at(-1), /nên mục tiêu là 1534 đến 1629 kcal mỗi ngày\./);
  assert.match(dailyTargets({ age: 12 }, "activity", "vi").message, /^Để tính mục tiêu mỗi ngày, hồ sơ cần có: tuổi từ 18 đến 100/);
});

test("the cart light and the food groups have Vietnamese words", () => {
  const cart = cartSummary(ruleBase, catalogue, [{ productId: cake.id, quantity: 1 }], null, "vi");
  assert.equal(cart.cartLight.nutrients.sugars.reason, "Đường 29 g trên 100 g của giỏ hàng: đỏ (xanh khi không quá 5 g, đỏ khi trên 22.5 g).");
  assert.equal(groupName("sugary-snacks", "vi"), "Đồ ăn vặt ngọt");
  assert.equal(groupName("Beverages", "en"), "Beverages");
  for (const g of catalogue.groups) assert.notEqual(groupName(g, "vi"), g, `no Vietnamese name for ${g}`);
  const q = { group: null, search: null, greenOnly: [], noRed: ["fat", "saturates", "sugars", "salt"], sortBy: null, order: null };
  assert.equal(describeQuery(q, "vi"), "Tất cả nhóm thực phẩm, không có đèn đỏ nào.");
});

test("lang is en unless the shop sends vi", () => {
  assert.equal(normalizeLang("vi"), "vi");
  assert.equal(normalizeLang("fr"), "en");
  assert.equal(normalizeLang(undefined), "en");
  assert.equal(parseInput({ messages: [{ role: "user", content: "a" }], lang: "vi" }).lang, "vi");
  assert.equal(parseInput({ messages: [{ role: "user", content: "a" }], lang: "<b>" }).lang, "en");
});

// One turn with a mock model.
const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 5, text: 5, reasoning: 0 } };
const say = (text) => ({ content: [{ type: "text", text }], finishReason: { unified: "stop", raw: "STOP" }, usage, warnings: [] });
const call = (toolName, input) => ({
  content: [{ type: "tool-call", toolCallId: `call-${toolName}`, toolName, input: JSON.stringify(input) }],
  finishReason: { unified: "tool-calls", raw: "STOP" },
  usage,
  warnings: [],
});
function scripted(modelId, results) {
  let i = 0;
  return new MockLanguageModelV4({ provider: "mock", modelId, doGenerate: async () => results[Math.min(i++, results.length - 1)] });
}
function useModels(models) {
  setModelFactory((id) => models[id]);
  return { getCatalogue: async () => catalogue, ruleBase, modelIds: Object.keys(models), loadCart: async () => [], policyId: "bmr" };
}
const ask = (content, extra = {}) => ({ messages: [{ role: "user", content }], page: { type: "list" }, lang: "vi", ...extra });
const promptText = (options) => JSON.stringify(options.prompt);

test.after(() => setModelFactory(null));

test("in Vietnamese the instructions ask for Vietnamese and a correct reply passes", async () => {
  const reply = "Bánh này có 29 g đường trên 100 g, ở mức đỏ.";
  const m1 = scripted("m1", [say(reply)]);
  const out = await answer(ask("Bánh này nhiều đường không?", { page: { type: "product", productId: cake.id }, profile }), useModels({ m1 }));
  assert.equal(out.source, "model");
  assert.equal(out.lang, "vi");
  assert.equal(out.reply, reply);
  assert.equal(out.targets.goalLabel, "Giảm cân");
  const system = promptText(m1.doGenerateCalls[0]);
  assert.match(system, /Reply in Vietnamese \(tiếng Việt\)/);
  assert.doesNotMatch(system, /Reply in English/);
  assert.match(system, /Sugary snacks \(Đồ ăn vặt ngọt\)/);
});

test("in Vietnamese a wrong reply gets the store's note, then the Vietnamese facts", async () => {
  const bad = say("Bánh này có 99 g đường trên 100 g.");
  const m1 = scripted("m1", [bad, bad]);
  const out = await answer(ask("Bao nhiêu đường?", { page: { type: "product", productId: cake.id } }), useModels({ m1 }));
  assert.equal(out.source, "template");
  assert.equal(out.check.problems[0].text, "99 g");
  assert.match(promptText(m1.doGenerateCalls[1]), /Write it in Vietnamese/);
  assert.equal(out.reply, replyFromFacts(cake, "vi"));
  assert.match(out.note, /không khớp với dữ liệu của cửa hàng/);
});

test("in Vietnamese the shop list gets the query in both languages", async () => {
  const query = { foodGroup: "Beverages", greenOnlyFor: ["sugars"], sortBy: "energy" };
  const m1 = scripted("m1", [call("find_products", query), say("Tôi đã lọc đồ uống có đèn xanh cho đường, năng lượng từ thấp đến cao.")]);
  const out = await answer(ask("Đồ uống ít đường"), useModels({ m1 }));
  assert.equal(out.source, "model", JSON.stringify(out.check));
  const [action] = out.actions;
  assert.equal(action.text, "Đồ uống, đèn xanh cho đường, sắp xếp theo năng lượng trên 100 g, từ thấp đến cao.");
  assert.equal(action.texts.en, "Beverages, green light for sugars, sorted by energy per 100 g, lowest first.");
  assert.match(promptText(m1.doGenerateCalls[1]), /Đồ uống, đèn xanh cho đường/);
});
