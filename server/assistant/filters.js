// R5. Act through the rules: the assistant's product filter is a query over
// the label rules. The store shows the query text above the list and logs it.
import { NUTRIENTS, NAMES } from "./rules.js";
import { productFacts } from "./facts.js";
import { sameGroup, fold } from "./catalogue.js";
import { groupName, NUTRIENT_WORDS, listOf } from "./i18n.js";

export const SORT_FIELDS = { energy: "energyKcal", fat: "fat", saturates: "saturates", sugars: "sugars", salt: "salt" };
const SORT_LABELS = { energy: "energy", fat: "fat", saturates: "saturates", sugars: "sugars", salt: "salt" };
const RANK = { green: 0, amber: 1, red: 2 };
export const MAX_IDS = 200; // products that the shop list can show for one query
export const DEFAULT_TOP = 6; // products described to the model

const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const uniq = (xs) => [...new Set(xs)];

export function normalizeQuery(raw = {}, groups = []) {
  const problems = [];
  let group = null;
  if (raw.foodGroup) {
    group = groups.find((g) => sameGroup(g, raw.foodGroup)) ?? null;
    if (!group) problems.push(`unknown food group "${raw.foodGroup}"`);
  }
  const search = typeof raw.search === "string" && raw.search.trim() ? raw.search.trim().slice(0, 60) : null;
  const greenOnly = uniq((raw.greenOnlyFor ?? []).filter((n) => NUTRIENTS.includes(n)));
  const noRed = uniq((raw.noRedFor ?? []).filter((n) => NUTRIENTS.includes(n) && !greenOnly.includes(n)));
  const sortBy = Object.hasOwn(SORT_FIELDS, raw.sortBy ?? "") ? raw.sortBy : null;
  const order = raw.order === "desc" ? "desc" : "asc";
  const top = Math.min(10, Math.max(1, Number(raw.limit) || DEFAULT_TOP));
  return { query: { group, search, greenOnly, noRed, sortBy, order: sortBy ? order : null, top }, problems };
}

// The query in words, for the shopper and the log.
export function describeQuery(q, lang = "en") {
  if (lang === "vi") return describeQueryVi(q);
  const parts = [];
  parts.push(q.group ?? "All food groups");
  if (q.search) parts.push(`name or brand matching "${q.search}"`);
  if (q.greenOnly.length) parts.push(`green light for ${list(q.greenOnly.map((n) => NAMES[n].toLowerCase()))}`);
  if (q.noRed.length) {
    parts.push(
      q.noRed.length === NUTRIENTS.length
        ? "no red light"
        : `no red light for ${list(q.noRed.map((n) => NAMES[n].toLowerCase()))}`
    );
  }
  if (q.sortBy) parts.push(`sorted by ${SORT_LABELS[q.sortBy]} per 100 g, ${q.order === "desc" ? "highest" : "lowest"} first`);
  return parts.join(", ") + ".";
}

const SORT_LABELS_VI = { energy: "năng lượng", ...NUTRIENT_WORDS.vi };

function describeQueryVi(q) {
  const words = (ns) => listOf(ns.map((n) => NUTRIENT_WORDS.vi[n]), "vi");
  const parts = [];
  parts.push(q.group ? groupName(q.group, "vi") : "Tất cả nhóm thực phẩm");
  if (q.search) parts.push(`tên hoặc nhãn hiệu có "${q.search}"`);
  if (q.greenOnly.length) parts.push(`đèn xanh cho ${words(q.greenOnly)}`);
  if (q.noRed.length) {
    parts.push(q.noRed.length === NUTRIENTS.length ? "không có đèn đỏ nào" : `không có đèn đỏ cho ${words(q.noRed)}`);
  }
  if (q.sortBy) {
    parts.push(`sắp xếp theo ${SORT_LABELS_VI[q.sortBy]} trên 100 g, ${q.order === "desc" ? "từ cao đến thấp" : "từ thấp đến cao"}`);
  }
  return parts.join(", ") + ".";
}

// lang: the language of text and message. texts holds the query in both
// languages, so that the shop list can follow a later change of language.
export function findProducts(ruleBase, catalogue, raw, lang = "en") {
  const { query, problems } = normalizeQuery(raw, catalogue.groups);
  if (problems.length) return { ok: false, problems, foodGroups: catalogue.groups };
  let rows = catalogue.products;
  if (query.group) rows = rows.filter((p) => sameGroup(p.group, query.group));
  if (query.search) {
    const words = fold(query.search).split(/\s+/).filter(Boolean);
    rows = rows.filter((p) => {
      const hay = fold(`${p.name ?? ""} ${p.brand ?? ""}`);
      return words.every((w) => hay.includes(w));
    });
  }
  const limits = [
    ...query.greenOnly.map((n) => [n, "green"]),
    ...query.noRed.map((n) => [n, "amber"]),
  ];
  const kept = [];
  let withoutValue = 0;
  for (const p of rows) {
    const facts = productFacts(ruleBase, p);
    let ok = true;
    for (const [n, worst] of limits) {
      const c = facts.lights[n].colour;
      if (c == null) {
        ok = false;
        withoutValue++;
        break;
      }
      if (RANK[c] > RANK[worst]) {
        ok = false;
        break;
      }
    }
    if (ok) kept.push({ p, facts });
  }
  if (query.sortBy) {
    const f = SORT_FIELDS[query.sortBy];
    const sign = query.order === "desc" ? -1 : 1;
    kept.sort((a, b) => {
      const va = a.p.per100[f];
      const vb = b.p.per100[f];
      if (va == null || vb == null) return va == null && vb == null ? a.p.id - b.p.id : va == null ? 1 : -1;
      return sign * (va - vb) || a.p.id - b.p.id;
    });
  }
  const texts = { en: describeQuery(query, "en"), vi: describeQuery(query, "vi") };
  const text = texts[lang] ?? texts.en;
  const vi = lang === "vi";
  let message;
  if (kept.length) {
    message = vi
      ? `Có ${kept.length} trong số ${rows.length} sản phẩm phù hợp: ${text}`
      : `${kept.length} of ${rows.length} products match: ${text}`;
  } else {
    message = vi
      ? `Không có sản phẩm nào phù hợp: ${text} Danh sách sản phẩm không thay đổi.`
      : `No product matches: ${text} The shop list is not changed.`;
  }
  return {
    ok: true,
    query,
    text,
    texts,
    total: kept.length,
    searched: rows.length,
    withoutValue,
    productIds: kept.slice(0, MAX_IDS).map((k) => k.p.id),
    top: kept.slice(0, query.top).map((k) => k.facts),
    message,
  };
}
