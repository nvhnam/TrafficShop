import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../utils/api";
import { useLanguage } from "../../i18n/language";
import TrafficLight from "../Visualization/Traffic Light System/TrafficLight";
import ProductCard, { ProductCardSkeleton } from "../Product/ProductCard";
import "./MainHome.css";

const EXAMPLE = {
  pack_size: "400g",
  serving_size: "100g",
  energy: 1046,
  calories: 250,
  fat: 11,
  saturates: 1.2,
  sugars: 24,
  salt: 0.2,
};

const FEATURES = [
  { key: "f1", icon: "fa-tags" },
  { key: "f2", icon: "fa-sliders" },
  { key: "f3", icon: "fa-comments" },
];

const Carousel = () => {
  const { t } = useLanguage();
  const [products, setProducts] = useState(null);

  useEffect(() => {
    let ignore = false;
    api
      .get("/product-with-nutrients", { params: { currentPage: 1, limit: 4 } })
      .then((res) => !ignore && setProducts(res.data.results ?? []))
      .catch(() => !ignore && setProducts([]));
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <>
      <section className="ts-hero">
        <div className="ts-container ts-hero-grid">
          <div>
            <h1>
              {t("home.title")} <span>TrafficShop</span>
            </h1>
            <p>{t("home.lead")}</p>
            <Link to="/product-list" className="ts-btn ts-btn--lg">
              {t("home.cta")}
              <i className="fa-solid fa-arrow-right" aria-hidden="true" />
            </Link>
          </div>
          <div className="ts-card ts-hero-label">
            <h2>{t("home.exampleTitle")}</h2>
            <TrafficLight nutrients={EXAMPLE} productId="example" />
            <ul>
              {["low", "medium", "high"].map((level) => (
                <li key={level}>
                  <span className={`ts-dot ts-dot--${level}`} aria-hidden="true" />
                  {t(`level.${level}`)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="ts-container ts-features">
        {FEATURES.map(({ key, icon }) => (
          <div key={key}>
            <i className={`fa-solid ${icon}`} aria-hidden="true" />
            <h2>{t(`home.${key}Title`)}</h2>
            <p>{t(`home.${key}Text`)}</p>
          </div>
        ))}
      </section>

      {(products === null || products.length > 0) && (
        <section className="ts-container ts-home-shop">
          <div className="ts-home-shop-head">
            <h2>{t("home.fromShop")}</h2>
            <Link to="/product-list" className="ts-link">
              {t("home.seeAll")}
            </Link>
          </div>
          <div className="ts-grid">
            {products === null
              ? [1, 2, 3, 4].map((n) => <ProductCardSkeleton key={n} />)
              : products.map((product) => (
                  <ProductCard
                    key={product.product_id}
                    product={product}
                    showLabel={localStorage.getItem("toggleState") !== "false"}
                  />
                ))}
          </div>
        </section>
      )}
    </>
  );
};
export default Carousel;
