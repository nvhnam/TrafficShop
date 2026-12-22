import { Button } from "@mui/material";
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
import { useLanguage, formatPrice } from "../../i18n/language";


const Cart = ({ isChecked }) => {
  const [cartItems, setCartItems] = useState([]);
  const [sessionExpired, setSessionExpired] = useState(false);
  const { lang, t } = useLanguage();
  const loggedInUser = useStoredUser();
  const loggedInUserId = loggedInUser?.user_id;

  useEffect(() => {
    if (!loggedInUserId || !isTokenValid()) return;
    let ignore = false;
    const fetchCartAndNutrition = async () => {
      const userId = loggedInUserId;


      try {
        const response = await api.get(
          `/cart-with-nutrients/${userId}`
        );
        // The response's totalNutrition is not used: CartCheck rates the
        // whole cart with the label rules.
        const { cartItem } = response.data;
        if (ignore) return;
        setCartItems(cartItem);
        setSessionExpired(false);
      } catch (err) {
        if (ignore) return;
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          setSessionExpired(true);
        } else {
          console.error("Error fetching cart: ", err);
        }
      }
    };
    fetchCartAndNutrition();
    return () => {
      ignore = true;
    };
  }, [loggedInUserId]);


  const handleRemove = (productId) => {
    const user = getStoredUser();
    if (!user) return;
    const userId = user.user_id;

    api
      .delete(`/cart/${userId}/${productId}`)
      .then(() => {
        setCartItems((prevItems) =>
          prevItems.filter((item) => item.product_id !== productId)
        );
        notifyCartChanged();
      })
      .catch((err) => {
        console.error("Error removing product: ", err);
        const status = err.response?.status;
        if (status === 401 || status === 403) {
          setSessionExpired(true);
        }
      });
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

  return (
    <>
      <div className="w-100 h-100 d-flex flex-column align-items-center gap-5 mb-3">
        <HeaderSub />
        <div
          className="d-flex flex-column w-100 h-100 p-2 my-5"
          style={{ maxWidth: "1200px", minHeight: "75vh" }}
        >
          <div className=" w-100 mt-5">
            <h1 className="text-center mb-5" style={{ color: "#f55f8d" }}>
              {t("cart.title")}
            </h1>
          </div>

          <div className="d-flex w-100 h-100 flex-column gap-5">
            {!loggedInUser ? (
              <p className="w-100 h-100 mt-5 text-center ">
                {t("cart.loginToView")}{" "}
                <Link to="/login">{t("cart.login")}</Link>
              </p>
            ) : sessionExpired ? (
              <p className="w-100 h-100 mt-5 text-center ">
                {t("auth.sessionExpired")}{" "}
                <Link to="/login">{t("cart.login")}</Link>
              </p>
            ) : cartItems.length > 0 ? (
              cartItems.map((item) => (
                <>
                  <div
                    className="d-flex align-items-center justify-content-center column-gap-4 mb-4 w-100 h-auto"
                    key={item.product_id}
                  >
                    <div
                      className="text-center"
                      style={{
                        width: "10rem",
                        height: "10rem",
                      }}
                    >
                      {item.img ? (
                        <img
                          style={{ objectFit: "fill" }}
                          className="w-100 h-100 overflow-hidden rounded"
                          src={item.img}
                          alt={item.product_name}
                        />
                      ) : (
                        <div className="w-100 h-100 d-flex align-items-center justify-content-center">
                          <span>{t("list.noImage")}</span>
                        </div>
                      )}
                    </div>

                    <div className="w-25 d-flex flex-column justify-content-center align-items-start">
                      <h3 className="text-left fs-4 ">{item.product_name}</h3>
                      <div className="d-flex flex-column justify-content-center h-auto mt-4">
                        <p className="fs-6 my-n2">
                          <span className="fw-bold">{t("pd.brand")} </span>
                          {item.brand}
                        </p>
                        <p className="fs-6 mb-n2">
                          <span className="fw-bold">{t("pd.origin")} </span>
                          {item.origin}
                        </p>
                        <p className="fs-6 mb-n2">
                          {t("cart.quantity", { count: item.quantity })}
                        </p>
                        {formatPrice(item.price, lang) && (
                          <>
                            <p className="fs-6 mb-n2">
                              <span className="fw-bold">{t("price.label")}: </span>
                              {formatPrice(item.price, lang)}
                            </p>
                            <p className="fs-6">
                              <span className="fw-bold">{t("cart.lineTotal")}: </span>
                              {formatPrice(
                                {
                                  amount:
                                    Number(item.price.amount) *
                                    (Number(item.quantity) || 1),
                                  currency: item.price.currency,
                                },
                                lang
                              )}
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="  d-flex justify-content-end w-auto">
                      <Button
                        onClick={() =>
                          handleRemove(
                            item.product_id,
                            item.calories,
                            item.quantity
                          )
                        }
                      >
                        {t("cart.remove")}
                      </Button>
                    </div>

                    {isChecked && (
                      <div className="w-auto">
                        <TrafficLight
                          showPerContainer={true}
                          productId={item.product_id}
                          showText={false}
                        />
                      </div>
                    )}
                  </div>
                </>
              ))
            ) : (
              <p className="w-100 h-100 mt-5 text-center ">
                {t("cart.empty")}
              </p>
            )}
            {totals.length > 0 && (
              <div className="text-center fw-bold fs-5">
                {totals.map((total) => (
                  <p key={total.currency} className="mb-1">
                    {t("cart.totalPrice")}: {formatPrice(total, lang)}
                  </p>
                ))}
              </div>
            )}
            {cartItems.length > 0 && isChecked && <CartCheck />}
          </div>
        </div>
      </div>
      <AssistantPanel page={{ type: "cart" }} />
      <Footer />
    </>
  );
};

export default Cart;
