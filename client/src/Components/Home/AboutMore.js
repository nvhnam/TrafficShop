import "./AboutMore.css";
import { Link } from "react-router-dom";
import HeaderSub from "./HeaderSub";
import Footer from "./Footer";
import LabelRules from "./LabelRules";
import { useLanguage } from "../../i18n/language";

const TERMS = ["more.calories", "more.fats", "more.saturates", "more.sugar", "more.salt"];

const COLOURS = [
  { key: "green", level: "low" },
  { key: "amber", level: "medium" },
  { key: "red", level: "high" },
];

const AboutMore = () => {
  const { t } = useLanguage();
  return (
    <>
      <HeaderSub />
      <main id="main" className="ts-main ts-container ts-about-more">
        <article>
          <h1>{t("more.welcome")}</h1>
          <p>{t("more.p1")}</p>
          <p>{t("more.p2")}</p>
          <ul>
            {COLOURS.map(({ key, level }) => (
              <li key={key}>
                <span className={`ts-dot ts-dot--${level}`} aria-hidden="true" />
                <span>
                  <strong>{t(`more.${key}`)}</strong>
                  {t(`more.${key}Text`)}
                </span>
              </li>
            ))}
          </ul>
          <p>
            {t("more.p3a")}{" "}
            {TERMS.map((key, i) => (
              <span key={key}>
                {i === TERMS.length - 1 ? `${t("more.and")} ` : i > 0 ? ", " : ""}
                <em>{t(key)}</em>
              </span>
            ))}
            {t("more.p3b")}
          </p>
          <p>{t("more.p4")}</p>
          <Link to="/product-list" className="ts-btn ts-btn--lg">
            {t("home.cta")}
          </Link>
        </article>
        <LabelRules />
      </main>
      <Footer />
    </>
  );
};
export default AboutMore;
