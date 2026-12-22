import { useState } from "react";
import { Link } from "react-router-dom";
import TrafficLight from "../Visualization/Traffic Light System/TrafficLight.js";
import { formatPrice, useLanguage } from "../../i18n/language";
import ProductImage from "./ProductImage";
import { addToCart } from "./addToCart";
import "./ProductCard.css";

const ProductCard = ({ product, showLabel }) => {
  const { lang, t } = useLanguage();
  const [adding, setAdding] = useState(false);
  const price = formatPrice(product.price, lang);

  const handleAdd = async () => {
    setAdding(true);
    await addToCart(product.product_id, t);
    setAdding(false);
  };

  return (
    <article className="ts-product">
      <Link
        to={`/product-detail/${product.product_id}`}
        className="ts-product-link"
      >
        <span className="ts-product-image">
          <ProductImage src={product.img} />
        </span>
        <h3 title={product.product_name}>{product.product_name}</h3>
        {showLabel && (
          <TrafficLight
            productId={product.product_id}
            nutrients={product.nutrients}
            showText={false}
            mainPage={true}
            showPerContainer={true}
          />
        )}
      </Link>
      <div className="ts-product-buy">
        {price && <span className="ts-product-price">{price}</span>}
        <button
          type="button"
          className="ts-btn"
          disabled={adding}
          onClick={handleAdd}
          aria-label={t("list.addNamed", { name: product.product_name })}
        >
          <i className="fa-solid fa-cart-plus" aria-hidden="true" />
          <span>{t("list.add")}</span>
        </button>
      </div>
    </article>
  );
};

export const ProductCardSkeleton = () => (
  <div className="ts-product ts-product--loading" aria-hidden="true">
    <div className="ts-skeleton ts-product-image" />
    <div className="ts-skeleton" style={{ height: 40 }} />
    <div className="ts-skeleton" style={{ height: 76 }} />
    <div className="ts-skeleton" style={{ height: 44 }} />
  </div>
);

export default ProductCard;
