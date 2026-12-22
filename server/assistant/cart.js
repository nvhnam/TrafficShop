// The shopper's cart, rated with the same rule base (R1): the energy of whole
// packs, a traffic light for the whole cart (each item weighted by its grams),
// and the mean energy density of the items.
import { NUTRIENTS, NAMES, fmt } from "./rules.js";
import { parseSize } from "./units.js";
import { NUTRIENT_TITLES, colourWord } from "./i18n.js";

export async function loadCartItems(userId) {
  const { dbPool } = await import("../dbconfig.js");
  const [rows] = await dbPool.query("SELECT product_id, quantity FROM cart WHERE user_id = ?", [userId]);
  return rows.map((r) => ({ productId: r.product_id, quantity: Number(r.quantity) || 1 }));
}

// items: [{ product, quantity }]. weighting "grams": nutrient per 100 g of
// everything in the cart. The cart has no single pack, so only the per-100 g
// thresholds for foods apply. Drinks count 1 ml as 1 g. lang: the language of
// the reasons (the shop shows them).
export function cartLight(ruleBase, items, lang = "en") {
  const T = ruleBase.thresholds.grams;
  const result = { nutrients: {}, missing: [] };
  for (const n of NUTRIENTS) {
    let num = 0;
    let den = 0;
    for (const { product, quantity = 1 } of items) {
      const v = product.per100[n];
      const size = parseSize(product.packSizeText).value;
      if (v == null || size == null) {
        result.missing.push(`${product.name}: ${v == null ? n : "pack size"}`);
        continue;
      }
      num += (v * size * quantity) / 100;
      den += size * quantity;
    }
    const value = den ? Number(((num / den) * 100).toFixed(2)) : null;
    const t = T[n];
    const colour = value == null ? null : value > t.HIGH_100G ? "red" : value > t.LOW ? "amber" : "green";
    let reason;
    if (lang === "vi") {
      const name = NUTRIENT_TITLES.vi[n];
      reason =
        value == null
          ? `${name}: không có giá trị.`
          : `${name} ${fmt(value)} g trên 100 g của giỏ hàng: ${colourWord(colour, "vi")} (xanh khi không quá ${fmt(t.LOW)} g, đỏ khi trên ${fmt(t.HIGH_100G)} g).`;
    } else {
      reason =
        value == null
          ? `${NAMES[n]}: no value.`
          : `${NAMES[n]} ${fmt(value)} g per 100 g of the cart: ${colour} (green up to ${fmt(t.LOW)} g, red above ${fmt(t.HIGH_100G)} g).`;
    }
    result.nutrients[n] = { value, colour, reason };
  }
  result.missing = [...new Set(result.missing)];
  return result;
}

export function cartSummary(ruleBase, catalogue, cartItems, targets = null, lang = "en") {
  const items = [];
  for (const it of cartItems) {
    const product = catalogue.byId.get(it.productId);
    if (product) items.push({ product, quantity: it.quantity });
  }
  let energyKcal = 0;
  let units = 0;
  let densitySum = 0;
  let densityUnits = 0;
  const energyMissing = [];
  const lines = [];
  const prices = new Map();
  for (const { product, quantity } of items) {
    const kcal = product.per100.energyKcal;
    const size = parseSize(product.packSizeText).value;
    units += quantity;
    if (kcal != null) {
      densitySum += kcal * quantity;
      densityUnits += quantity;
    }
    const packKcal = kcal == null || size == null ? null : Math.round((kcal * size) / 100);
    if (packKcal == null) energyMissing.push(product.name);
    else energyKcal += packKcal * quantity;
    const price = product.price ? { amount: product.price.amount, currency: product.price.currency } : null;
    if (price) prices.set(price.currency, (prices.get(price.currency) ?? 0) + price.amount * quantity);
    lines.push({ productId: product.id, name: product.name, quantity, kcalPer100: kcal, packKcal, price });
  }
  const summary = {
    items: lines,
    products: items.length,
    units,
    energyOfPacksKcal: Math.round(energyKcal),
    energyMissingFor: energyMissing,
    meanEnergyDensityKcalPer100g: densityUnits ? Math.round(densitySum / densityUnits) : null,
    cartLight: cartLight(ruleBase, items, lang),
    totalPrice: [...prices].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })),
    linesNotInCatalogue: cartItems.length - items.length,
  };
  if (targets?.ok) {
    summary.dailyTarget = { min: targets.min, max: targets.max };
    summary.shareOfDailyMaximumPercent = targets.max ? Math.round((summary.energyOfPacksKcal / targets.max) * 100) : null;
  }
  return summary;
}
