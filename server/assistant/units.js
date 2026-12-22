// Pack and serving sizes, parsed as the store's label parses them
// (split and convert in client/src/Components/Visualization/Nutrients/NutrientsData.js),
// so that the assistant's colours equal the colours on the product cards.

export function splitSize(input) {
  if (typeof input !== "string") return { value: null, unit: null };
  const match = input.match(/([\d.]+)([a-zA-Z]+)/);
  if (!match) return { value: null, unit: null };
  return { value: parseFloat(match[1]), unit: match[2].toLowerCase() };
}

export function convertSize({ value, unit }) {
  if (unit === "kg") return { value: value * 1000, unit: "grams" };
  if (unit === "l" || unit === "litre") return { value: value * 1000, unit: "ml" };
  if (unit === "g" || unit === "gr" || unit === "gram") return { value, unit: "grams" };
  if (unit === "oz") return { value: value * 28.3495, unit: "grams" };
  if (unit === "lbs" || unit === "lb") return { value: value * 453.592, unit: "grams" };
  return { value, unit };
}

export const parseSize = (text) => convertSize(splitSize(text));

// "g" or "ml", for text.
export const unitSymbol = (unit) => (unit === "ml" ? "ml" : "g");
