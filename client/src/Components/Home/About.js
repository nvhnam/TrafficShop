import React from "react";
import "./About.css";
import myCheck from "../../asset/check-mark.png";
import myAbout from "../../asset/aboutUs.png";
import systemFlow from "../../asset/SystemFlow.jpg";
import { useScroll } from "./ScrollContext";
import { Link } from "react-router-dom";
import { useLanguage } from "../../i18n/language";

const About = () => {
  const { aboutRef } = useScroll();
  const { t } = useLanguage();

  return (
    <div className="about" ref={aboutRef}>
      <div className="about_content">
        <div
          className="left_about wow animate__ animate__fadeInLeft animated"
          data-wow-duration="2s"
          data-wow-delay="0.2s"
          style={{
            visibility: "visible",
            animationDuration: "2s",
            animationDelay: "0.2s",
            animationName: "fadeInUp",
          }}
        >
          <div className="img-about">
            <img src={systemFlow} alt="imgAbout" />
            <div className="about_overlay"></div>
          </div>
        </div>
        <div
          className="right_about wow animate__ animate__fadeInRight animated"
          data-wow-duration="2s"
          data-wow-delay="0.2s"
          style={{
            visibility: "visible",
            animationDuration: "2s",
            animationDelay: "0.2s",
            animationName: "fadeInRight",
          }}
        >
          <div className="aboutUs">
            <h3 style={{ color: "#D89834" }}>{t("about.kicker")}</h3>
            <h1>
              {t("about.title1")} <br />
              {t("about.title2")}
            </h1>
          </div>
          <p style={{ lineHeight: "1.8" }}>{t("about.body")}</p>
          <ul style={{ paddingLeft: "1.5rem", lineHeight: "2" }}>
            <li>
              <img
                src={myCheck}
                style={{ width: "1.5rem", marginRight: "0.5rem" }}
                alt="tickAbout"
              />
              {t("about.point1")}
            </li>
            <li>
              <img
                src={myCheck}
                style={{ width: "1.5rem", marginRight: "0.5rem" }}
                alt="tickAbout"
              />
              {t("about.point2")}
            </li>
            <li>
              <img
                src={myCheck}
                style={{ width: "1.5rem", marginRight: "0.5rem" }}
                alt="tickAbout"
              />
              {t("about.point3")}
            </li>
            <li>
              <img
                src={myCheck}
                style={{ width: "1.5rem", marginRight: "0.5rem" }}
                alt="tickAbout"
              />
              {t("about.point4")}
            </li>
          </ul>
          <Link to="/about-us-more">
            <button
              style={{ backgroundColor: "#D89834" }}
              className="btn-learn-more"
            >
              {t("about.more")}
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default About;
