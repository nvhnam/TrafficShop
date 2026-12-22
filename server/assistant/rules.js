// R1. One source of truth: the assistant uses the store's own label rules.
// The rules come from config/thresholds.json ('label' block), which
// scripts/check-thresholds.mjs keeps equal to the client's thresholds.json.
// The colour decision is the one of client/src/Components/Visualization/Colors/getColor.js:
// UK front-of-pack criteria, foods per 100 g and drinks (sold in ml) per 100 ml,
// and the per-portion limit on a stated serving above 100 g (foods) or 150 ml (drinks).
// test/rules.test.js checks that both give the same colour for every product.
import { createRequire } from "module";
import { parseSize, unitSymbol } from "./units.js";

const require = createRequire(import.meta.url);
const THRESHOLDS = require("../config/thresholds.json");

export const NUTRIENTS = ["fat", "saturates", "sugars", "salt"];
export const NAMES = { fat: "Fat", saturates: "Saturates", sugars: "Sugars", salt: "Salt" };
// Reference intakes of an adult for %RI, as in the store (NutrientsData.js).
export const RI = { fat: 70, saturates: 20, sugars: 90, salt: 6 };
export const SOURCE = "UK front-of-pack guidance (DH and FSA 2016)";
const KEYS = ["LOW", "MEDIUM", "HIGH_100G", "HIGH_PORTION"];

// thresholds: { grams, ml } (per nutrient). portionOver: { grams, ml }, the
// serving size above which the per-portion limit applies. version: the rules' version text.
export function loadRuleBase(file = THRESHOLDS) {
  const label = file?.label;
  if (!label?.grams || !label?.ml || !label?.portionOver) {
    throw new Error("config/thresholds.json has no complete 'label' block");
  }
  for (const unit of ["grams", "ml"]) {
    for (const n of NUTRIENTS) {
      for (const k of KEYS) {
        if (typeof label[unit][n]?.[k] !== "number") throw new Error(`config/thresholds.json: label.${unit}.${n}.${k} is missing`);
      }
    }
    if (typeof label.portionOver[unit] !== "number") throw new Error(`config/thresholds.json: label.portionOver.${unit} is missing`);
  }
  return {
    thresholds: { grams: label.grams, ml: label.ml },
    portionOver: { grams: label.portionOver.grams, ml: label.portionOver.ml },
    version: label.version ?? null,
    ri: RI,
    source: SOURCE,
  };
}

// What the label needs from a product's sizes: foods or drinks (the unit of
// the pack: ml means drinks), and the stated serving in g or ml, if any.
export function labelBasis(packSizeText, servingSizeText) {
  const pack = parseSize(packSizeText);
  const serving = parseSize(servingSizeText);
  const usable = serving.value != null && Number.isFinite(serving.value) && (serving.unit === "grams" || serving.unit === "ml");
  return { unit: pack.unit === "ml" ? "ml" : "grams", serving: usable ? serving.value : null };
}

// Numbers in traces: at most 2 decimals, no trailing zeros.
export const fmt = (x) => (x == null ? "?" : String(+Number(x).toFixed(2)));

// The amount in a pack or serving, rounded as the store rounds it before the
// comparison (toFixed(1) in NutrientsData.js).
export const amountIn = (per100, sizeValue) =>
  per100 == null || sizeValue == null ? null : Number(((per100 * sizeValue) / 100).toFixed(1));

// The colour of one nutrient, with the rule that produced it (R2).
// basis: labelBasis(pack, serving) of the product, or null (foods, no serving).
export function lightFor(ruleBase, nutrient, per100, basis) {
  const unitKey = basis?.unit === "ml" ? "ml" : "grams";
  const t = ruleBase.thresholds[unitKey][nutrient];
  const cutoff = ruleBase.portionOver[unitKey];
  const u = "g"; // nutrient amounts are grams
  const ref = unitSymbol(unitKey); // per 100 g, or per 100 ml for drinks
  const criteria = unitKey === "ml" ? "drinks" : "foods";
  const name = NAMES[nutrient];
  const thresholds = { low: t.LOW, high: t.HIGH_100G, highPortion: t.HIGH_PORTION, portionOver: cutoff };
  if (per100 == null) {
    return {
      nutrient, colour: null, per100: null, unit: u, ref, criteria, rule: "missing", thresholds,
      trace: `${name}: the catalogue has no value, so the label has no colour.`,
    };
  }
  const serving = basis?.serving ?? null;
  const portion = amountIn(per100, serving);
  const highPortion = serving != null && serving > cutoff && portion > t.HIGH_PORTION;
  let colour;
  let rule;
  let because;
  if (per100 > t.HIGH_100G) {
    colour = "red";
    rule = "high-per-100";
    because = `${fmt(per100)} ${u} is above ${fmt(t.HIGH_100G)} ${u} per 100 ${ref}`;
  } else if (highPortion) {
    colour = "red";
    rule = "high-per-portion";
    because = `a ${fmt(serving)} ${ref} serving has ${fmt(portion)} ${u}, above ${fmt(t.HIGH_PORTION)} ${u} per portion (servings over ${fmt(cutoff)} ${ref})`;
  } else if (per100 > t.LOW) {
    colour = "amber";
    rule = "medium-per-100";
    because = `${fmt(per100)} ${u} is above ${fmt(t.LOW)} ${u} and not above ${fmt(t.HIGH_100G)} ${u} per 100 ${ref}`;
  } else {
    colour = "green";
    rule = "low-per-100";
    because = `${fmt(per100)} ${u} is not above ${fmt(t.LOW)} ${u} per 100 ${ref}`;
  }
  return {
    nutrient, colour, rule, per100, serving, portion, unit: u, ref, criteria, thresholds,
    trace: `${name} ${fmt(per100)} ${u} per 100 ${ref}: ${colour}, because ${because} (UK criteria for ${criteria}).`,
  };
}

// The four colours of one product. product: { per100, packSizeText, servingSizeText }.
export function productLights(ruleBase, product) {
  const basis = labelBasis(product.packSizeText, product.servingSizeText);
  return Object.fromEntries(NUTRIENTS.map((n) => [n, lightFor(ruleBase, n, product.per100?.[n] ?? null, basis)]));
}

// The bands of the shop's colour filter are the label's colours.
export const BAND_COLOUR = { low: "green", medium: "amber", high: "red" };

// bands: { fat, saturates, sugars, salt }, each "all", "low", "medium" or "high"
// (anything else is ignored). A product without a value has no colour and
// matches no band.
export function matchesBands(ruleBase, product, bands = {}) {
  const wanted = NUTRIENTS.filter((n) => Object.hasOwn(BAND_COLOUR, bands[n] ?? ""));
  if (!wanted.length) return true;
  const lights = productLights(ruleBase, product);
  return wanted.every((n) => lights[n].colour === BAND_COLOUR[bands[n]]);
}

// The label rules as a short table, for the assistant's instructions.
export function rulesTable(ruleBase) {
  const g = ruleBase.thresholds.grams;
  const m = ruleBase.thresholds.ml;
  const po = ruleBase.portionOver;
  const lines = NUTRIENTS.map(
    (n) =>
      `- ${NAMES[n]}: green up to ${fmt(g[n].LOW)} g, amber up to ${fmt(g[n].HIGH_100G)} g, red above ${fmt(g[n].HIGH_100G)} g per 100 g; ` +
      `also red when a serving over ${fmt(po.grams)} g holds more than ${fmt(g[n].HIGH_PORTION)} g. Reference intake ${RI[n]} g.`
  );
  const drinks = NUTRIENTS.map(
    (n) => `${NAMES[n].toLowerCase()} green up to ${fmt(m[n].LOW)} g, red above ${fmt(m[n].HIGH_100G)} g, or above ${fmt(m[n].HIGH_PORTION)} g in a serving over ${fmt(po.ml)} ml`
  );
  return [
    ...lines,
    `- Products sold in ml use the UK criteria for drinks, per 100 ml: ${drinks.join("; ")}.`,
    "- The colour is the same per 100 g, per serving and per pack: the per-portion limit uses the serving that the product states, never the whole pack.",
  ].join("\n");
}
