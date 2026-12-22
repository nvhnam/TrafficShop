import { toProduct } from "../assistant/catalogue.js";

const NUTRIENT_KEYS = ["energy", "calories", "fat", "saturates", "sugars", "salt"];

export function fromDbRow(row) {
  return {
    ...toProduct(row),
    imgSmall: row.img_small ?? null,
    ingredients: row.ingredients ?? "",
    price: null,
  };
}

const priceOf = (p) => (p.price ? { amount: p.price.amount, currency: p.price.currency } : null);

export function toListItem(p) {
  return {
    product_id: p.id,
    product_name: p.name,
    img: p.img,
    nutrients: {
      pack_size: p.packSizeText,
      serving_size: p.servingSizeText,
      energy: p.per100.energyKj,
      calories: p.per100.energyKcal,
      fat: p.per100.fat,
      saturates: p.per100.saturates,
      sugars: p.per100.sugars,
      salt: p.per100.salt,
    },
    price: priceOf(p),
  };
}

export function toProductRow(p) {
  return {
    product_id: p.id,
    product_name: p.name,
    brand: p.brand ?? "",
    ingredients: p.ingredients ?? "",
    img: p.img,
    img_small: p.imgSmall ?? null,
    origin: p.origin ?? null,
    price: priceOf(p),
  };
}

export function toNutrientRow(p) {
  return {
    product_id: p.id,
    pack_size: p.packSizeText,
    serving_size: p.servingSizeText,
    energy: p.per100.energyKj,
    calories: p.per100.energyKcal,
    fat: p.per100.fat,
    saturates: p.per100.saturates,
    sugars: p.per100.sugars,
    salt: p.per100.salt,
    price: priceOf(p),
  };
}

export function toCategoryRow(p) {
  return { product_id: p.id, level_0: p.group ?? null };
}

export function toProductNutrientRow(p) {
  return { ...toProductRow(p), ...toNutrientRow(p) };
}

const round = (value, digits) => parseFloat(value.toFixed(digits));

export function buildCartView(lines, products) {
  const totals = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, 0]));
  const prices = new Map();
  const cartItems = [];
  for (const line of lines) {
    const p = products.get(Number(line.product_id));
    if (!p) continue;
    const nutrients = toNutrientRow(p);
    const quantity = line.quantity;
    for (const k of NUTRIENT_KEYS) totals[k] += nutrients[k] * quantity;
    if (p.price) {
      prices.set(p.price.currency, (prices.get(p.price.currency) ?? 0) + p.price.amount * quantity);
    }
    cartItems.push({
      ...toProductRow(p),
      quantity,
      ...Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, nutrients[k]])),
      caloriesPerProduct: round(nutrients.calories * quantity, 1),
    });
  }
  return {
    cartItems,
    totalNutrition: Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, round(totals[k], 1)])),
    totalPrice: [...prices].map(([currency, amount]) => ({ currency, amount: round(amount, 2) })),
  };
}
