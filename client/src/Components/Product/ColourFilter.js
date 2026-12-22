import { useLanguage } from "../../i18n/language";
import "./ColourFilter.css";

export const NUTRIENT_FILTERS = [
  { name: "fat", labelKey: "nutrient.fat" },
  { name: "saturates", labelKey: "nutrient.saturatedFat" },
  { name: "sugars", labelKey: "nutrient.sugars" },
  { name: "salt", labelKey: "nutrient.salt" },
];

export const LEVELS = ["all", "low", "medium", "high"];

const ColourFilter = ({ filters, onChange, onClear, active }) => {
  const { t } = useLanguage();
  return (
    <div className="ts-filter">
      <div className="ts-filter-head">
        <h2>{t("list.trafficLight")}</h2>
        {active && (
          <button type="button" className="ts-link" onClick={onClear}>
            {t("list.clearFilters")}
          </button>
        )}
      </div>
      <p>{t("list.filterHelp")}</p>
      {NUTRIENT_FILTERS.map(({ name, labelKey }) => (
        <fieldset key={name}>
          <legend>{t(labelKey)}</legend>
          <div className="ts-levels">
            {LEVELS.map((level) => (
              <label key={level} className={`ts-level ts-level--${level}`}>
                <input
                  type="radio"
                  name={`filter-${name}`}
                  value={level}
                  checked={filters[name] === level}
                  onChange={() => onChange(name, level)}
                />
                <span>
                  {level !== "all" && (
                    <span
                      className={`ts-dot ts-dot--${level}`}
                      aria-hidden="true"
                    />
                  )}
                  {t(`level.${level}`)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
};

export default ColourFilter;
