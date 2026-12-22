import { Button } from "@mui/material";
import { api, API_URL } from "../../utils/api";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import Footer from "../Home/Footer.js";
import HeaderSub from "../Home/HeaderSub.js";
import ChartButton from "./ChartButton.js";
import "./ProductDetail.css";
import LoadingIndicator from "../Loading/LoadingIndicator.js";
import { getStoredUser } from "../../utils/auth";
import AssistantPanel from "../Assistant/AssistantPanel";
import { askFromPage, notifyCartChanged } from "../Assistant/assistantApi";
import { useLanguage, formatPrice } from "../../i18n/language";

const ProductDetail = ({ isChecked }) => {
  const [product, setProduct] = useState(null);
  const { productId } = useParams();
  const [errorMessage, setErrorMessage] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const { lang, t } = useLanguage();

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");
    if (storedUser && token) {
      setLoggedIn(true);
    } else {
      setLoggedIn(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    setProduct(null);
    const fetchProductAndNutrients = async () => {
      setLoading(true);
      try {
        // Fetch product nutrients
        const nutrientResponse = await api.get(
          `/product-nutrients/${productId}`
        );

        if (ignore) return;
        setProduct(nutrientResponse.data);
      } catch (error) {
        if (!ignore) console.error("Error fetching product and nutrients:", error);
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    if (productId) {
      fetchProductAndNutrients();
    }
    return () => {
      ignore = true;
    };
  }, [productId]);

  if (product === null) {
    return <LoadingIndicator />;
  }

  const handleAddToCart = async () => {
    try {
      const user = getStoredUser();
      const userId = user?.user_id;

      if (!user || !localStorage.getItem("token")) {
        setErrorMessage(t("cart.loginToAdd"));
        return;
      }

      const response = await api.post(
        "/cart/add",
        {
          userId: userId,
          productId: product.product_id,
        },
        {
          headers: { "Content-Type": "application/json" },
        }
      );

      if (response.status === 200) {
        setErrorMessage("");
        notifyCartChanged();
        alert(t("cart.added"));
      } else {
        setErrorMessage(t("cart.addFailed"));
      }
    } catch (error) {
      console.error("Error adding product to cart:", error);
      if (error.response?.status === 401) {
        setErrorMessage(t("auth.sessionExpired"));
      } else {
        setErrorMessage(t("cart.addError"));
      }
    }
  };

  return (
    <>
      <HeaderSub />
      {loading ? (
        <LoadingIndicator />
      ) : (
        <div
          className="pd w-100 mt-4 d-flex flex-column align-items-center"
          key={product.product_id}
        >
          {isChecked ? (
            <>
              <h3 style={{ color: "#D89834" }}>{t("pd.howMuch")}</h3>
              <div style={{ display: "flex", justifyContent: "center" }}>
                <ChartButton productId={product.product_id} />
              </div>
            </>
          ) : (
            <h3 style={{ color: "#D89834" }}>{t("pd.services")}</h3>
          )}

          <div
            className="pd_content d-md-flex d-sm-block align-items-start flex-row justify-content-center w-100"
            style={{ maxWidth: "1300px", height: "480px" }}
          >
            <div
              style={{ backgroundColor: "#FDEED8" }}
              className="pd_item w-25 p-0 rounded"
            >
              {product.img ? (
                <img
                  src={product.img}
                  className="rounded-top w-100 h-100px mb-3"
                  style={{ objectFit: "contain", height: "300px" }}
                  alt={product.product_name}
                />
              ) : (
                <div
                  className="d-flex align-items-center justify-content-center mb-3"
                  style={{ height: "300px" }}
                >
                  <span>{t("list.noImage")}</span>
                </div>
              )}
              <h3 className="text-center">{product.product_name}</h3>

              <p className="mt-3" style={{ textAlign: "left" }}>
                <span>{t("pd.brand")}</span> {product.brand}
              </p>
              {formatPrice(product.price, lang) && (
                <p className="fw-bold" style={{ textAlign: "left" }}>
                  {t("price.label")}: {formatPrice(product.price, lang)}
                </p>
              )}
              <div className="d-flex justify-content-between align-items-center w-100 mt-n2">
                <p
                  className="my-auto w-50 text-break"
                  style={{
                    textAlign: "left",
                    wordBreak: "break-word",
                    height: "1.4rem",
                    overflow: "hidden",
                  }}
                >
                  <span>{t("pd.origin")}</span> {product.origin}
                </p>

                <div className="d-flex w-50 pr-2 justify-content-center">
                  <Button
                    variant="contained"
                    size="medium"
                    className="px-5 text-center py-2 mr-3"
                    onClick={handleAddToCart}
                    style={{ backgroundColor: "#D89834" }}
                    aria-label={t("list.addToCart")}
                    title={t("list.addToCart")}
                  >
                    <span className="text-center mx-auto">
                      <i className="fa-solid fa-cart-shopping text-center"></i>
                    </span>
                  </Button>
                </div>
              </div>
              {errorMessage && (
                <p className="text-center fs-6 mt-1" style={{ color: "red" }}>
                  {errorMessage}
                </p>
              )}
            </div>

            <div style={{ backgroundColor: "#FDEED8" }} className="pd_item">
              <h3 className="text-center">{t("pd.ingredients")}</h3>
              <div className="w-100 h-75 d-flex flex-column justify-content-between">
                <p>{product.ingredients}</p>
              </div>
            </div>

            <div
              style={{ backgroundColor: "#FDEED8" }}
              className="pd_item w-25 ta-ask-card"
            >
              <h3 className="text-center">{t("pd.askTitle")}</h3>
              <p>{t("pd.askText")}</p>
              {[
                t("ask.goodChoice"),
                t("ask.whyColours"),
                t("ask.alternative"),
              ].map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => askFromPage(question)}
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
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
