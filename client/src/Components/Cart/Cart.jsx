import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getStoredUser,
  isTokenValid,
  useStoredUser,
} from "../../utils/auth";
import { api } from "../../utils/api";
import Footer from "../Home/Footer";
import HeaderSub from "../Home/HeaderSub";
import TrafficLight from "../Visualization/Traffic Light System/TrafficLight";
import AssistantPanel from "../Assistant/AssistantPanel";
import CartCheck from "../Assistant/CartCheck";
import { notifyCartChanged } from "../Assistant/assistantApi";
import { showToast } from "../Common/Toast";
import ProductImage from "../Product/ProductImage";
import { useLanguage, formatPrice, formatWhole } from "../../i18n/language";
import "./Cart.css";

const Notice = ({ icon, title, text, to, action }) => (
  <div className="ts-empty">
    <i className={`fa-solid ${icon}`} aria-hidden="true" />
    <h2>{title}</h2>
    {text && <p>{text}</p>}
    <Link to={to} className="ts-btn">
      {action}
    </Link>
  </div>
);

const Cart = ({ isChecked }) => {
  const [cartItems, setCartItems] = useState([]);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [removing, setRemoving] = useState(null);
  const { lang, t } = useLanguage();
  const loggedInUser = useStoredUser();
  const loggedInUserId = loggedInUser?.user_id;

  useEffect(() => {
    if (!loggedInUserId || !isTokenValid()) {
      setLoading(false);
      return undefined;
    }
    let ignore = false;
    setLoading(true);
    setFailed(false);
    api
      .get(`/cart-with-nutrients/${loggedInUserId}`)
      .then((response) => {
        if (ignore) return;
        if (response.data?.status === "error") {
          setFailed(true);
          return;
        }
        setCartItems(response.data.cartItem ?? []);
        setSessionExpired(false);
      })
      .catch((err) => {
        if (ignore) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          setSessionExpired(true);
        } else {
          console.error("Error fetching cart: ", err);
          setFailed(true);
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [loggedInUserId, attempt]);

  const handleRemove = async (productId) => {
    const user = getStoredUser();
    if (!user) return;
    setRemoving(productId);
    try {
      const response = await api.delete(`/cart/${user.user_id}/${productId}`);
      if (response.data?.status === "error") throw new Error("not removed");
      setCartItems((items) =>
        items.filter((item) => item.product_id !== productId)
      );
      notifyCartChanged();
      showToast({ text: t("cart.removed") });
    } catch (err) {
      console.error("Error removing product: ", err);
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        setSessionExpired(true);
      } else {
        showToast({ text: t("cart.removeFailed"), type: "error" });
      }
    } finally {
      setRemoving(null);
    }
  };

  const totals = Object.values(
    cartItems.reduce((sums, item) => {
      const amount = Number(item.price?.amount);
      const currency = item.price?.currency;
      if (!currency || !Number.isFinite(amount)) return sums;
      const quantity = Number(item.quantity) || 1;
      const sum = sums[currency] || { currency, amount: 0 };
      sum.amount += amount * quantity;
      sums[currency] = sum;
      return sums;
    }, {})
  );
  const units = cartItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 1),
    0
  );

  const renderItem = (item) => {
    const price = formatPrice(item.price, lang);
    const quantity = Number(item.quantity) || 1;
    const maker = [item.brand, item.origin].filter(Boolean).join(", ");
    return (
      <li key={item.product_id} className="ts-card">
        <Link
          to={`/product-detail/${item.product_id}`}
          className="ts-cart-image"
          tabIndex={-1}
          aria-hidden="true"
        >
          <ProductImage src={item.img} />
        </Link>
        <div className="ts-cart-name">
          <Link to={`/product-detail/${item.product_id}`}>
            <h2>{item.product_name}</h2>
          </Link>
          {maker && <p>{maker}</p>}
          <p>
            {t("cart.quantity", { count: item.quantity })}
            {price && ` × ${price}`}
          </p>
        </div>
        <div className="ts-cart-side">
          {price && (
            <span className="ts-cart-line">
              <span className="visually-hidden">{t("cart.lineTotal")}: </span>
              {formatPrice(
                {
                  amount: Number(item.price.amount) * quantity,
                  currency: item.price.currency,
                },
                lang
              )}
            </span>
          )}
          <button
            type="button"
            disabled={removing === item.product_id}
            onClick={() => handleRemove(item.product_id)}
            aria-label={t("cart.removeNamed", { name: item.product_name })}
          >
            <i className="fa-regular fa-trash-can" aria-hidden="true" />
            {t("cart.remove")}
          </button>
        </div>
        {isChecked && (
          <div className="ts-cart-label">
            <span>{t("cart.lightPack")}</span>
            <TrafficLight
              showPerContainer={true}
              productId={item.product_id}
              showText={false}
              mainPage={true}
            />
          </div>
        )}
      </li>
    );
  };

  const renderCart = () => {
    if (sessionExpired) {
      return (
        <Notice
          icon="fa-clock-rotate-left"
          title={t("auth.sessionExpired")}
          to="/login"
          action={t("cart.login")}
        />
      );
    }
    if (!loggedInUser) {
      return (
        <Notice
          icon="fa-basket-shopping"
          title={t("cart.loginToView")}
          to="/login"
          action={t("cart.login")}
        />
      );
    }
    if (loading) {
      return (
        <div
          className="ts-cart-items"
          role="status"
          aria-label={t("common.loading")}
        >
          {[1, 2, 3].map((n) => (
            <div key={n} className="ts-skeleton" style={{ height: 150 }} />
          ))}
        </div>
      );
    }
    if (failed) {
      return (
        <div className="ts-empty">
          <i className="fa-solid fa-plug-circle-xmark" aria-hidden="true" />
          <h2>{t("common.loadError")}</h2>
          <p>{t("common.loadErrorHelp")}</p>
          <button
            type="button"
            className="ts-btn"
            onClick={() => setAttempt((n) => n + 1)}
          >
            {t("common.retry")}
          </button>
        </div>
      );
    }
    if (cartItems.length === 0) {
      return (
        <Notice
          icon="fa-basket-shopping"
          title={t("cart.empty")}
          text={t("cart.emptyHelp")}
          to="/product-list"
          action={t("cart.browse")}
        />
      );
    }
    return (
      <div className="ts-cart-grid">
        <ul className="ts-cart-items">{cartItems.map(renderItem)}</ul>
        <aside className="ts-cart-summary">
          <section className="ts-card">
            <h2>{t("cart.summary")}</h2>
            <dl>
              <div>
                <dt>{t("cart.items")}</dt>
                <dd>{formatWhole(units, lang)}</dd>
              </div>
              {totals.map((total) => (
                <div key={total.currency} className="ts-cart-total">
                  <dt>{t("cart.totalPrice")}</dt>
                  <dd>{formatPrice(total, lang)}</dd>
                </div>
              ))}
            </dl>
            <Link to="/product-list" className="ts-btn ts-btn--ghost">
              {t("cart.browse")}
            </Link>
          </section>
          {isChecked && <CartCheck />}
        </aside>
      </div>
    );
  };

  return (
    <>
      <HeaderSub />
      <main id="main" className="ts-main ts-container ts-cart">
        <h1>{t("cart.title")}</h1>
        {renderCart()}
      </main>
      <AssistantPanel page={{ type: "cart" }} />
      <Footer />
    </>
  );
};

export default Cart;
