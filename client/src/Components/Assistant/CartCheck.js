// The cart rated by the server with the store's label rules (whole packs, and
// a traffic light for everything in the cart). Shown on the cart page.
import { useCallback, useEffect, useState } from "react";
import { CART_CHANGED_EVENT, askFromPage, fetchCartSummary, loadProfile } from "./assistantApi";
import { formatWhole, useLanguage } from "../../i18n/language";
import "./AssistantPanel.css";

const NUTRIENTS = [
  ["fat", "nutrient.fat"],
  ["saturates", "nutrient.saturates"],
  ["sugars", "nutrient.sugars"],
  ["salt", "nutrient.salt"],
];

export default function CartCheck() {
  const [summary, setSummary] = useState(null);
  const { lang, t } = useLanguage();

  // The server writes the colour reasons (the pills' tooltips) in lang, so a
  // change of language fetches the summary again.
  const refresh = useCallback(() => {
    fetchCartSummary(loadProfile(), lang)
      .then(setSummary)
      .catch(() => setSummary(null));
  }, [lang]);

  useEffect(() => {
    refresh();
    window.addEventListener(CART_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(CART_CHANGED_EVENT, refresh);
  }, [refresh]);

  if (!summary || !summary.units) return null;

  return (
    <section className="ts-card ta-cart-check">
      <h2>{t("cc.title")}</h2>
      <p>
        {t("cc.energy")} <b>{formatWhole(summary.energyOfPacksKcal, lang)} kcal</b>
        {summary.dailyTarget
          ? t("cc.share", {
              percent: summary.shareOfDailyMaximumPercent,
              max: formatWhole(summary.dailyTarget.max, lang),
            })
          : t("cc.noProfile")}
      </p>
      {summary.meanEnergyDensityKcalPer100g != null && (
        <p>{t("cc.mean", { kcal: summary.meanEnergyDensityKcalPer100g })}</p>
      )}
      <p>{t("cc.lightTitle")}</p>
      <div className="ta-pills">
        {NUTRIENTS.map(([key, nameKey]) => {
          const n = summary.cartLight.nutrients[key];
          return (
            <span key={key} className={`ta-pill ${n.colour ?? ""}`} title={n.reason}>
              {t(nameKey)} {n.value == null ? t("cc.noValue") : `${n.value} g`}
            </span>
          );
        })}
      </div>
      {summary.energyMissingFor.length > 0 && (
        <p>{t("cc.missing", { names: summary.energyMissingFor.join(", ") })}</p>
      )}
      <button type="button" className="ts-btn" onClick={() => askFromPage(t("cc.askQuestion"))}>
        {t("cc.ask")}
      </button>
    </section>
  );
}
