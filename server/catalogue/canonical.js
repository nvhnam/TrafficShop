export const GROUPS = Object.freeze([
  "Beverages",
  "Cereals and potatoes",
  "Composite foods",
  "Fat and sauces",
  "Fish Meat Eggs",
  "Fruits and vegetables",
  "Milk and dairy products",
  "Others",
  "Salty snacks",
  "Sugary snacks",
]);

export const NUTRIENT_FIELDS = Object.freeze(["energyKj", "energyKcal", "fat", "saturates", "sugars", "salt"]);

const SIZE_TEXT = /^\d+(?:\.\d+)?(?:g|kg|ml|l)$/;
const DATE_TEXT = /^\d{4}-\d{2}-\d{2}$/;

const isText = (value) => typeof value === "string";

export function validateProduct(product, { allowNullNutrients = false } = {}) {
  const problems = [];
  if (!product || typeof product !== "object") return ["not an object"];

  if (!Number.isInteger(product.id)) problems.push("id is not an integer");
  if (!isText(product.name) || product.name === "") problems.push("name is empty");
  if (!isText(product.brand)) problems.push("brand is not text");
  if (product.origin !== null && !isText(product.origin)) problems.push("origin is not text or null");
  if (!isText(product.img)) problems.push("img is not text");
  if (!isText(product.imgSmall)) problems.push("imgSmall is not text");
  if (!isText(product.ingredients)) problems.push("ingredients is not text");
  if (!GROUPS.includes(product.group)) problems.push("group is not one of the groups");

  for (const field of ["packSizeText", "servingSizeText"]) {
    const value = product[field];
    if (value !== null && !(isText(value) && SIZE_TEXT.test(value))) problems.push(`${field} is not a size text or null`);
  }

  if (!product.per100 || typeof product.per100 !== "object") {
    problems.push("per100 is missing");
  } else {
    for (const field of NUTRIENT_FIELDS) {
      const value = product.per100[field];
      const missing = value === null || value === undefined;
      if (missing ? !allowNullNutrients : !Number.isFinite(value) || value < 0) problems.push(`per100.${field} is not a number`);
    }
  }

  const price = product.price;
  if (price !== null && price !== undefined) {
    if (!Number.isFinite(price.amount) || price.amount <= 0) problems.push("price.amount is not a positive number");
    if (!isText(price.currency) || price.currency === "") problems.push("price.currency is empty");
    if (!isText(price.observedAt) || !DATE_TEXT.test(price.observedAt)) problems.push("price.observedAt is not a date");
  } else if (price === undefined) {
    problems.push("price is missing");
  }
  return problems;
}
