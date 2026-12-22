import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../utils/api";
import Footer from "../Home/Footer.js";
import HeaderSub from "../Home/HeaderSub.js";
import ChartButton from "./ChartButton.js";
import ProductImage from "./ProductImage";
import { addToCart } from "./addToCart";
import LoadingIndicator from "../Loading/LoadingIndicator.js";
import AssistantPanel from "../Assistant/AssistantPanel";
import { askFromPage } from "../Assistant/assistantApi";
import { useLanguage, formatPrice, formatWhole } from "../../i18n/language";
import "./ProductDetail.css";

const QUESTIONS = ["ask.goodChoice", "ask.whyColours", "ask.alternative"];

const ProductDetail = ({ isChecked }) => {
  const { productId } = useParams();
  const [product, setProduct] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const { lang, t } = useLanguage();

  useEffect(() => {
    let ignore = false;
    setProduct(null);
    setFailed(false);
    api
      .get(`/product-nutrients/${productId}`)
      .then((response) => {
        if (ignore) return;
        if (response.data?.product_id) setProduct(response.data);
        else setFailed(true);
      })
      .catch((error) => {
        console.error("Error fetching product and nutrients:", error);
        if (!ignore) setFailed(true);
      });
    return () => {
      ignore = true;
    };
  }, [productId, attempt]);

  if (!product) {
    return (
      <>
        <HeaderSub />
        <main id="main" className="ts-main ts-container ts-detail">
          {failed ? (
            <div className="ts-empty">
              <i className="fa-solid fa-box-open" aria-hidden="true" />
              <h1>{t("pd.notFound")}</h1>
              <button
                type="button"
                className="ts-btn"
                onClick={() => setAttempt((n) => n + 1)}
              >
                {t("common.retry")}
              </button>
              <Link to="/product-list" className="ts-link">
                {t("pd.back")}
              </Link>
            </div>
          ) : (
            <LoadingIndicator />
          )}
        </main>
        <Footer />
      </>
    );
  }

  const handleAddToCart = async () => {
    setAdding(true);
    await addToCart(product.product_id, t);
    setAdding(false);
  };

  const price = formatPrice(product.price, lang);
  const drink = /[\d.]\s*(ml|l|litre)\b/i.test(product.pack_size ?? "");
  const facts = [
    [t("pd.pack"), product.pack_size],
    [t("pd.serving"), product.serving_size],
    [
      t("pd.energy", { unit: drink ? "ml" : "g" }),
      product.calories != null
        ? `${formatWhole(product.calories, lang)} kcal`
        : null,
    ],
    [t("pd.origin").replace(/:$/, ""), product.origin],
  ].filter(([, value]) => value);

  return (
    <>
      <HeaderSub />
      <main id="main" className="ts-main ts-container ts-detail">
        <Link to="/product-list" className="ts-back">
          <i className="fa-solid fa-arrow-left" aria-hidden="true" />
          {t("pd.back")}
        </Link>

        <div className="ts-detail-grid">
          <section className="ts-card ts-detail-product">
            <div className="ts-detail-image">
              <ProductImage
                src={product.img}
                alt={product.product_name}
                lazy={false}
              />
            </div>
            {product.brand && (
              <p className="ts-detail-brand">{product.brand}</p>
            )}
            <h1>{product.product_name}</h1>
            <dl>
              {facts.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="ts-detail-buy">
              {price && <span className="ts-detail-price">{price}</span>}
              <button
                type="button"
                className="ts-btn ts-btn--lg"
                disabled={adding}
                onClick={handleAddToCart}
              >
                <i className="fa-solid fa-cart-plus" aria-hidden="true" />
                {t("list.addToCart")}
              </button>
            </div>
          </section>

          <div className="ts-detail-side">
            {isChecked && (
              <section className="ts-card">
                <h2>{t("pd.howMuch")}</h2>
                <ChartButton product={product} />
              </section>
            )}

            <section className="ts-card ta-ask-card">
              <h2>{t("pd.askTitle")}</h2>
              <p>{t("pd.askText")}</p>
              <div>
                {QUESTIONS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => askFromPage(t(key))}
                  >
                    {t(key)}
                  </button>
                ))}
              </div>
            </section>

            <section className="ts-card">
              <h2>{t("pd.ingredients")}</h2>
              <p className="ts-detail-ingredients">
                {product.ingredients || t("pd.noIngredients")}
              </p>
            </section>
          </div>
        </div>
      </main>
      <AssistantPanel
        page={{
          type: "product",
          productId: product.product_id,
          productName: product.product_name,
        }}
      />
      <Footer />
    </>
  );
};

export default ProductDetail;
