import React, { useEffect, useState } from "react";
import "./Header.css";
import myBrandIcon from "../../asset/spy_2062774.png";
import { api, API_URL } from "../../utils/api";
import {
  CART_CHANGED_EVENT,
  clearAssistantData,
} from "../Assistant/assistantApi";
import LanguageSwitch from "../../i18n/LanguageSwitch";
import { useLanguage } from "../../i18n/language";
import { useScroll } from "./ScrollContext";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  getStoredUser,
  useStoredUser,
  isTokenValid,
  clearAuth,
  notifyAuthChanged,
} from "../../utils/auth";

const useCartCount = (userId, loggedIn) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!loggedIn || !userId) {
      setCount(0);
      return undefined;
    }
    let ignore = false;
    const refresh = () =>
      api
        .get(`/cart/${userId}`)
        .then((res) => {
          if (ignore) return;
          const items = res.data?.cartItem;
          setCount(
            Array.isArray(items)
              ? items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
              : 0
          );
        })
        .catch(() => {});
    refresh();
    window.addEventListener(CART_CHANGED_EVENT, refresh);
    return () => {
      ignore = true;
      window.removeEventListener(CART_CHANGED_EVENT, refresh);
    };
  }, [userId, loggedIn]);

  return count;
};

const Header = ({ variant = "landing" }) => {
  const sub = variant === "sub";
  const { scrollToAbout } = useScroll();
  const storedUser = useStoredUser();
  const loggedIn = !!storedUser && isTokenValid();
  const username = loggedIn ? String(storedUser.username ?? "") : "";
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const cartCount = useCartCount(storedUser?.user_id, loggedIn);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    const existing = getStoredUser();

    if (existing && isTokenValid()) return;

    // Stale user without a valid token: drop it and try to re-issue via /profile.
    if (existing) clearAuth();

    fetch(`${API_URL}/profile`, {
      method: "GET",
      credentials: "include",
      mode: "cors",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.user_id) {
          localStorage.setItem("user", JSON.stringify(data.user));
          if (data.token) localStorage.setItem("token", data.token);
          notifyAuthChanged();
        }
      })
      .catch((err) => console.error("Error fetching profile: ", err));
  }, []);

  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.error("Error logging out: ", err);
    }

    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("userInfo");
    clearAssistantData();
    notifyAuthChanged();
    setMenuOpen(false);
    navigate(sub ? "/product-list" : "/");
  };

  return (
    <header className="ts-header">
      <a className="ts-skip" href="#main">
        {t("common.skip")}
      </a>
      <div className="ts-container ts-header-row">
        <Link to="/" className="ts-brand">
          <img src={myBrandIcon} alt="" width="34" height="34" />
          <span>
            Traffic<b>Shop</b>
          </span>
        </Link>

        <nav
          id="ts-menu"
          className={`ts-nav ${menuOpen ? "is-open" : ""}`}
          aria-label={t("nav.main")}
        >
          <NavLink to="/product-list">{t("nav.products")}</NavLink>
          {sub ? (
            <NavLink to="/about-us-more">{t("nav.about")}</NavLink>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                scrollToAbout();
              }}
            >
              {t("nav.about")}
            </button>
          )}
          <span className="ts-nav-account">
            {loggedIn ? (
              <>
                <span className="ts-user" title={username}>
                  <i className="fa-solid fa-circle-user" aria-hidden="true" />
                  <span>{username}</span>
                </span>
                <button type="button" onClick={handleLogout}>
                  {t("nav.logout")}
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login">{t("nav.login")}</NavLink>
                <NavLink to="/signup" className="ts-nav-signup">
                  {t("nav.signup")}
                </NavLink>
              </>
            )}
          </span>
        </nav>

        <div className="ts-header-tools">
          <LanguageSwitch />
          <NavLink to="/cart" className="ts-cart-link" title={t("nav.cart")}>
            <i className="fa-solid fa-cart-shopping" aria-hidden="true" />
            <span className="ts-cart-text">{t("nav.cart")}</span>
            {cartCount > 0 && <span className="ts-cart-count">{cartCount}</span>}
          </NavLink>
          <button
            type="button"
            className="ts-menu-button"
            aria-expanded={menuOpen}
            aria-controls="ts-menu"
            aria-label={t("nav.menu")}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <i
              className={`fa-solid ${menuOpen ? "fa-xmark" : "fa-bars"}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
