import "./AboutMore.css";
import HeaderSub from "./HeaderSub";
import { useLanguage } from "../../i18n/language";

const TERMS = ["more.calories", "more.fats", "more.saturates", "more.sugar", "more.salt"];

const AboutMore = () => {
  const { t } = useLanguage();
  return (
    <div className="about-more">
      <HeaderSub />
      <div className="about-more-content">
        <strong className="animate__animated animate__fadeInDown animate__delay-1s">
          {t("more.kicker")}
        </strong>
        <div
          className="about-more-content"
          style={{ lineHeight: "1.8", textAlign: "justify" }}
        >
          <h2 className="mb-3" style={{ color: "#D89834" }}>
            {t("more.welcome")}
          </h2>
          <p>{t("more.p1")}</p>
          <p>{t("more.p2")}</p>
          <ul style={{ marginLeft: "20px", marginBottom: "1rem" }}>
            <li>
              <span style={{ color: "#198754" }}>{t("more.green")}</span> -{" "}
              {t("more.greenText")}
            </li>
            <li>
              <span style={{ color: "#ffc107" }}>{t("more.amber")}</span> -{" "}
              {t("more.amberText")}
            </li>
            <li>
              <span style={{ color: "#dc3545" }}>{t("more.red")}</span> -{" "}
              {t("more.redText")}
            </li>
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
          <p
            className="mt-4"
            style={{ fontStyle: "italic", fontSize: "1.1rem" }}
          >
            {t("more.p4")}
          </p>
        </div>
      </div>
    </div>
  );
};
export default AboutMore;
