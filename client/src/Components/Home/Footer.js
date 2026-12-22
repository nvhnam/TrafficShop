import React from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../i18n/language";
import "./Footer.css";

const Footer = () => {
  const { t } = useLanguage();
  return (
    <footer className="ts-footer">
      <div className="ts-container ts-footer-grid">
        <div className="ts-footer-about">
          <strong>TrafficShop</strong>
          <p>{t("footer.about")}</p>
        </div>
        <nav aria-label={t("footer.shop")}>
          <h2>{t("footer.shop")}</h2>
          <Link to="/product-list">{t("nav.products")}</Link>
          <Link to="/cart">{t("nav.cart")}</Link>
          <Link to="/about-us-more">{t("nav.about")}</Link>
        </nav>
        <nav aria-label={t("footer.account")}>
          <h2>{t("footer.account")}</h2>
          <Link to="/login">{t("nav.login")}</Link>
          <Link to="/signup">{t("nav.signup")}</Link>
        </nav>
        <nav aria-label={t("footer.project")}>
          <h2>{t("footer.project")}</h2>
          <a href="https://github.com/nvhnam/TrafficShop/tree/main">
            {t("footer.source")}
          </a>
          <a href="https://nguyenviethoangnam.vercel.app/">{t("footer.team")}</a>
        </nav>
      </div>
      <div className="ts-container ts-footer-end">
        © {new Date().getFullYear()} TrafficShop
      </div>
    </footer>
  );
};
export default Footer;
