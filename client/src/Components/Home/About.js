import React from "react";
import { Link } from "react-router-dom";
import { useScroll } from "./ScrollContext";
import { useLanguage } from "../../i18n/language";
import LabelRules from "./LabelRules";
import "./About.css";

const About = () => {
  const { aboutRef } = useScroll();
  const { t } = useLanguage();

  return (
    <section id="about" className="ts-container ts-about" ref={aboutRef}>
      <div>
        <h2>
          {t("about.title1")} {t("about.title2")}
        </h2>
        <p>{t("about.body")}</p>
        <Link to="/about-us-more" className="ts-btn ts-btn--ghost">
          {t("about.more")}
        </Link>
      </div>
      <LabelRules />
    </section>
  );
};

export default About;
