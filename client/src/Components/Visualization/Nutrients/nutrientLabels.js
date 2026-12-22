// The text shown for each nutrient key of NutrientsData (Fat, Saturates,
// Sugars, Salt). The keys themselves stay English: getColor reads them.
const LABEL_KEYS = {
  Fat: "nutrient.fat",
  Saturates: "nutrient.saturatesShort",
  Sugars: "nutrient.sugars",
  Salt: "nutrient.salt",
};

export const nutrientLabel = (key, t) => (LABEL_KEYS[key] ? t(LABEL_KEYS[key]) : key);
