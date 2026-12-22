import React, { useEffect } from "react";
import "./Header.css";
import myBrandIcon from "../../asset/spy_2062774.png";
import Container from "react-bootstrap/Container";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import { API_URL } from "../../utils/api";
import { clearAssistantData } from "../Assistant/assistantApi";
import LanguageSwitch from "../../i18n/LanguageSwitch";
import { useLanguage } from "../../i18n/language";
import { useScroll } from "./ScrollContext";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@mui/material";
import {
  getStoredUser,
  useStoredUser,
  isTokenValid,
  clearAuth,
  notifyAuthChanged,
} from "../../utils/auth";


// Landing variant uses plain href links (full reload); sub variant uses router links.
const NavItem = ({ sub, to, ...rest }) =>
  sub ? (
    <Nav.Link as={Link} to={to} {...rest} />
  ) : (
    <Nav.Link href={to} {...rest} />
  );

const Header = ({ variant = "landing" }) => {
  const sub = variant === "sub";
  const { scrollToAbout } = useScroll();
  const storedUser = useStoredUser();
  const loggedIn = !!storedUser && isTokenValid();
  const username = loggedIn ? String(storedUser.username ?? "") : "";
  const navigate = useNavigate();
  const { t } = useLanguage();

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
    navigate(sub ? "/product-list" : "/");
  };

  return (
    <div className="header-container">
      <Navbar
        fixed="top"
        className="header-navbar"
        collapseOnSelect
        expand="md"
      >
        <Container fluid="md">
          <div className="header-brand">
            <Navbar.Brand {...(sub ? { as: Link, to: "/" } : { href: "#home" })}>
              <img
                src={myBrandIcon}
                className="brand-icon"
                alt="Icon Visualization"
              />
              <h1 className="brand-title">
                <span className="nutri">Traffic</span>
                <span className="guide">Shop</span>
              </h1>
            </Navbar.Brand>
          </div>

          <Navbar.Toggle className="menu-toggle">&#9776;</Navbar.Toggle>
          <Navbar.Collapse id="responsive-navbar-nav">
            <Nav className="me-auto">
              {sub ? (
                <Nav.Link as={Link} to="/about-us-more">
                  {t("nav.about")}
                </Nav.Link>
              ) : (
                <Nav.Link href="#about" onClick={scrollToAbout}>
                  {t("nav.about")}
                </Nav.Link>
              )}
              <NavItem sub={sub} to="/product-list">
                {t("nav.products")}
              </NavItem>
            </Nav>

            {/* The language switch comes first, before the cart or the log-in links. */}
            <Nav className={`right-navbar ${loggedIn ? "w-auto mw-75" : ""}`}>
              {loggedIn ? (
                <div className="user-section">
                  <LanguageSwitch />
                  <NavItem
                    sub={sub}
                    to="/cart"
                    className="cart-icon"
                    title={t("nav.cart")}
                    aria-label={t("nav.cart")}
                  >
                    <i className="fa-solid fa-cart-shopping"></i>
                  </NavItem>
                  <Nav.Link
                    className="user-info"
                    style={{ pointerEvents: "none" }}
                  >
                    <i
                      className="fa-solid fa-user"
                      style={{ marginRight: "8px" }}
                    ></i>
                    {username.length >= 10
                      ? username.substr(0, 10) + "..."
                      : username}
                  </Nav.Link>
                  <Button onClick={handleLogout} className="logout-btn">
                    {t("nav.logout")}
                  </Button>
                </div>
              ) : (
                <>
                  <LanguageSwitch />
                  <NavItem sub={sub} to="/login">
                    {t("nav.login")}
                  </NavItem>
                  <NavItem sub={sub} to="/signup">
                    {t("nav.signup")}
                  </NavItem>
                </>
              )}
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </div>
  );
};

export default Header;
