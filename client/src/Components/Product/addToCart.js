import { api } from "../../utils/api";
import { getStoredUser } from "../../utils/auth";
import { showToast } from "../Common/Toast";
import { notifyCartChanged } from "../Assistant/assistantApi";

export const addToCart = async (productId, t) => {
  const login = { to: "/login", label: t("cart.login") };
  const user = getStoredUser();
  if (!user || !localStorage.getItem("token")) {
    showToast({ text: t("cart.loginToAdd"), type: "error", link: login });
    return false;
  }
  try {
    const response = await api.post("/cart/add", {
      userId: user.user_id,
      productId,
    });
    if (response.data?.status === "error" || response.data?.error) {
      showToast({ text: t("cart.addFailed"), type: "error" });
      return false;
    }
    notifyCartChanged();
    showToast({
      text: t("cart.added"),
      link: { to: "/cart", label: t("cart.view") },
    });
    return true;
  } catch (error) {
    console.error("Error adding product to cart:", error);
    const expired = error.response?.status === 401;
    showToast({
      text: t(expired ? "auth.sessionExpired" : "cart.addError"),
      type: "error",
      link: expired ? login : null,
    });
    return false;
  }
};
