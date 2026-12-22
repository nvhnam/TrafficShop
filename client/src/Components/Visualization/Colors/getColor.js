import THRESHOLDS from "./thresholds.json";

// The colour of one nutrient on the traffic-light label, by the UK
// front-of-pack criteria (DH and FSA 2016) in thresholds.json.
//
// The colour belongs to the product, not to the view: the product page shows
// the same colours per serving and per container, and so do the cards, the
// cart and every chart. server/assistant/rules.js applies the same rules.
//
// - Products sold in ml (packUnit "ml") use the criteria for drinks, per 100 ml;
//   everything else uses the criteria for foods, per 100 g.
// - Red: above the high value per 100 g (or 100 ml), or a serving larger than
//   the portion cut-off (100 g for foods, 150 ml for drinks) that holds more
//   than the per-portion limit.
// - Amber: above the low value per 100 g. Green: at or below it.
//
// valuePer100g: the nutrient per 100 g or 100 ml.
// valuePerServing: the nutrient in one serving (as NutrientsData computes it).
// servingSize, servingUnit: the serving that the product states ("grams" or "ml").
// packUnit: the unit of the pack ("grams" or "ml"), which picks foods or drinks.
const MISSING_COLOR = "#BDBDBD";

const getColor = (
  label,
  valuePer100g,
  valuePerServing,
  servingSize,
  servingUnit,
  packUnit
) => {
  let color = "#89C22E";
  if (typeof label !== "string") return color;
  const nutrient = label.toLowerCase();

  const unitKey = packUnit === "ml" ? "ml" : "grams";
  const t = THRESHOLDS[unitKey]?.[nutrient];
  if (!t) return color;

  // A missing value has no colour (as in server/assistant/rules.js), not green.
  if (valuePer100g == null || !Number.isFinite(Number(valuePer100g))) {
    return MISSING_COLOR;
  }

  const portionOver = THRESHOLDS.portionOver?.[unitKey];
  const hasServing =
    servingSize != null &&
    Number.isFinite(Number(servingSize)) &&
    (servingUnit === "grams" || servingUnit === "ml");
  const hasPerServing =
    valuePerServing != null && Number.isFinite(Number(valuePerServing));
  const isHighPortion =
    hasServing &&
    hasPerServing &&
    portionOver != null &&
    Number(servingSize) > portionOver &&
    Number(valuePerServing) > t.HIGH_PORTION;

  const per100 = Number(valuePer100g);
  if (per100 > t.HIGH_100G || isHighPortion) {
    color = "#F15829";
  } else if (per100 > t.LOW) {
    color = "#FECB02";
  }

  return color;
};

export default getColor;
