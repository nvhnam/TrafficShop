import React from "react";
import "./MainHome.css";
import trafficLight from "../../asset/trafficLight.png";
import { Link } from "react-router-dom";
import { useLanguage } from "../../i18n/language";

const Carousel = () => {
  const { t } = useLanguage();
  return (
    <div className="main-home">
      <div className="left_main-home">
        <h3
          className="animate__animated animate__fadeInUp"
          style={{ color: "#D89834" }}
        >
          {t("home.kicker")}
        </h3>
        <h1 className="animate__animated animate__fadeInUp animate__delay-1s">
          {t("home.title")}
        </h1>
        <h1 className="animate__animated animate__fadeInUp animate__delay-1s">
          <span style={{ color: "#D89834" }}>Traffic</span>
          <span style={{ color: "black" }}>Shop</span>
        </h1>
        <div className="desciption_main-home">
          <ul className="animate__animated animate__fadeInUp animate__delay-2s">
            <li>
              <i
                className="las la-check"
                style={{ backgroundColor: "#D89834" }}
              />
              {t("home.point1")}
            </li>
            <li>
              <i
                className="las la-check"
                style={{ backgroundColor: "#D89834" }}
              />
              {t("home.point2")}
            </li>
          </ul>
          <Link to="/product-list">
            <button
              className="btn-quote animate__animated animate__fadeInUp animate__delay-3s"
              style={{ backgroundColor: "#D89834" }}
            >
              {t("home.start")}
            </button>
          </Link>
        </div>
      </div>
      <div className="right_main-home">
        <div className="main-home__img animate__animated animate__fadeInUp animate__delay-2s">
          <img src={trafficLight} alt="Food Healthy Paramid" />
        </div>
      </div>
    </div>
  );
};
export default Carousel;
