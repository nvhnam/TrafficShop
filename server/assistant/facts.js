// The facts that the assistant may state about one product (R1, R2, R4).
// The model gets these facts. It does not compute numbers or colours itself.
import { NUTRIENTS, RI, lightFor, amountIn, labelBasis } from "./rules.js";
import { parseSize, unitSymbol } from "./units.js";
import { notInCatalogueFor } from "./catalogue.js";

// Values that the catalogue does not have for any product. R4: the assistant says so.
export const NOT_IN_CATALOGUE = notInCatalogueFor([]);

// basis "pack" is what product cards and the cart show. "serving" is the other
// view of the product page. The basis changes only which size the facts lead
// with; the colours are the product's and are the same for both.
export function productFacts(ruleBase, product, { basis = "pack", notInCatalogue = NOT_IN_CATALOGUE } = {}) {
  const pack = parseSize(product.packSizeText);
  const serving = parseSize(product.servingSizeText);
  const label = labelBasis(product.packSizeText, product.servingSizeText);
  const missing = [];
  if (pack.value == null) missing.push("pack size");
  if (serving.value == null) missing.push("serving size");
  for (const [k, v] of Object.entries(product.per100)) if (v == null) missing.push(k);

  const lights = {};
  const amounts = { pack: {}, serving: {} };
  const ri = { per100: {}, pack: {}, serving: {} };
  for (const n of NUTRIENTS) {
    lights[n] = lightFor(ruleBase, n, product.per100[n], label);
    ri.per100[n] = product.per100[n] == null ? null : Number(((product.per100[n] / RI[n]) * 100).toFixed(1));
    for (const [k, s] of [["pack", pack], ["serving", serving]]) {
      amounts[k][n] = amountIn(product.per100[n], s.value);
      ri[k][n] = amounts[k][n] == null ? null : Number(((amounts[k][n] / RI[n]) * 100).toFixed(1));
    }
  }
  const kcal = product.per100.energyKcal;
  const kj = product.per100.energyKj;
  const energyIn = (s) => ({
    kcal: kcal == null || s.value == null ? null : Math.round((kcal * s.value) / 100),
    kj: kj == null || s.value == null ? null : Math.round((kj * s.value) / 100),
  });
  const sized = (s) => (s.value == null ? null : { value: +s.value.toFixed(1), unit: unitSymbol(s.unit) });
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    group: product.group,
    img: product.img ?? null,
    price: product.price ? { amount: product.price.amount, currency: product.price.currency } : null,
    basis,
    unit: unitSymbol(label.unit),
    pack: sized(pack),
    serving: sized(serving),
    per100: { ...product.per100 },
    amounts,
    ri,
    energy: { per100: { kcal, kj }, pack: energyIn(pack), serving: energyIn(serving) },
    lights,
    missing,
    notInCatalogue,
  };
}

// The facts in the form that the model gets (a tool result or the page context).
// targets: the shopper's daily targets, if known, so that the share of the
// daily maximum comes from code too.
export function factsForModel(facts, targets = null) {
  const out = {
    productId: facts.id,
    product: facts.name,
    brand: facts.brand,
    price: facts.price ?? null,
    foodGroup: facts.group,
    valuesPer100: facts.unit,
    per100_g: Object.fromEntries(NUTRIENTS.map((n) => [n, facts.per100[n]])),
    energyPer100: { kcal: facts.per100.energyKcal, kj: facts.per100.energyKj },
    pack: facts.pack,
    serving: facts.serving,
    inPack_g: facts.amounts.pack,
    inServing_g: facts.amounts.serving,
    percentReferenceIntakeInPack: facts.ri.pack,
    energyInPack: facts.energy.pack,
    energyInServing: facts.energy.serving,
    labelColours: Object.fromEntries(
      NUTRIENTS.map((n) => [n, { colour: facts.lights[n].colour, reason: facts.lights[n].trace }])
    ),
    missingValues: facts.missing,
    valuesTheStoreDoesNotHave: facts.notInCatalogue,
  };
  const share = shareOfTarget(facts, targets);
  if (share) out.energyInPackShareOfDailyMaximum = share;
  return out;
}

// The energy of one pack as a share of the daily maximum, computed in code.
export function shareOfTarget(facts, targets) {
  const kcal = facts.energy.pack.kcal;
  if (!targets?.ok || kcal == null || !targets.max) return null;
  return { percent: Math.round((kcal / targets.max) * 100), dailyMaximumKcal: targets.max };
}
