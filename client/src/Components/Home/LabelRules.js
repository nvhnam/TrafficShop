import THRESHOLDS from "../Visualization/Colors/thresholds.json";
import { useLanguage } from "../../i18n/language";
import "./LabelRules.css";

const NUTRIENTS = ["fat", "saturates", "sugars", "salt"];

const LabelRules = () => {
  const { lang, t } = useLanguage();
  const number = (value) =>
    value.toLocaleString(lang === "vi" ? "vi-VN" : "en-GB");

  return (
    <div className="ts-card ts-rules">
      <h3>{t("about.tableTitle")}</h3>
      <table>
        <thead>
          <tr>
            <td />
            {["low", "medium", "high"].map((level) => (
              <th key={level} scope="col" className={`is-${level}`}>
                {t(`level.${level}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {NUTRIENTS.map((key) => {
            const limits = THRESHOLDS.grams[key];
            const low = number(limits.LOW);
            const high = number(limits.HIGH_100G);
            return (
              <tr key={key}>
                <th scope="row">{t(`nutrient.${key}`)}</th>
                <td>{t("about.upTo", { value: low })}</td>
                <td>{t("about.between", { low, high })}</td>
                <td>{t("about.over", { value: high })}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>{t("home.exampleNote")}</p>
    </div>
  );
};

export default LabelRules;
