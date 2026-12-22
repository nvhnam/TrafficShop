import { NutrientsData } from "./Nutrients/NutrientsData";
import { nutrientLabel } from "./Nutrients/nutrientLabels";
import getColor from "./Colors/getColor";
import { formatWhole, useLanguage } from "../../i18n/language";

const LEVELS = {
  "#89C22E": "low",
  "#FECB02": "medium",
  "#F15829": "high",
};

const useNutritionView = ({ productId, nutrients, showPerContainer }) => {
  const {
    wOneHundredGram,
    wServing,
    perServing,
    wContainer,
    perContainer,
    packSize,
    servingSize,
    packUnit,
    servingUnit,
    energy,
  } = NutrientsData(productId, nutrients);
  const { lang, t } = useLanguage();

  if (!energy || !wOneHundredGram || !perServing || !perContainer) {
    return { ready: false, rows: [], t };
  }

  const percents = showPerContainer ? perContainer : perServing;
  const amounts = showPerContainer ? wContainer : wServing;
  const size = showPerContainer ? packSize : servingSize;
  const unit = showPerContainer ? packUnit : servingUnit;

  const rows = Object.keys(percents).map((key) => {
    const per100 = wOneHundredGram[key];
    const missing = per100 == null || !Number.isFinite(Number(per100));
    const color = getColor(
      key,
      per100,
      wServing[key],
      servingSize,
      servingUnit,
      packUnit
    );
    const level = LEVELS[color];
    const name = nutrientLabel(key, t);
    const amount = missing ? "–" : `${amounts[key]}g`;
    const percent = missing ? "–" : `${percents[key]}%`;
    return {
      key,
      name,
      color,
      amount,
      percent,
      value: missing ? 0 : Number(percents[key]),
      description: `${name}: ${amount}, ${percent}${
        level ? `, ${t(`level.${level}`)}` : ""
      }`,
    };
  });

  return {
    ready: true,
    t,
    rows,
    heading: t("tl.each", {
      what: t(showPerContainer ? "tl.container" : "tl.serving"),
      size: Math.round(size * 10) / 10,
      unit: unit === "grams" ? t("tl.grams") : unit,
    }),
    typical: t("tl.typical", {
      unit: packUnit === "ml" ? "ml" : "g",
      kj: formatWhole(energy.Energy, lang),
      kcal: formatWhole(energy.Calories, lang),
    }),
  };
};

export default useNutritionView;
