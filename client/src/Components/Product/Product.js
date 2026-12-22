/* eslint-disable no-mixed-operators */
/* eslint-disable no-restricted-globals */
/* eslint-disable no-global-assign */
import { Button } from "@mui/material";
import { api, API_URL } from "../../utils/api";
import { MDBInput } from "mdb-react-ui-kit";
import { useEffect, useRef, useState } from "react";
import { Card } from "react-bootstrap";
import Col from "react-bootstrap/Col";
import Pagination from "react-bootstrap/Pagination";
import Row from "react-bootstrap/Row";
import { Link } from "react-router-dom";
import "rsuite/dist/rsuite.min.css";
import Footer from "../Home/Footer";
import HeaderSub from "../Home/HeaderSub";
import TrafficLight from "../Visualization/Traffic Light System/TrafficLight.js";
import Category from "./Category";
import "./Product.css";
import LoadingIndicator from "../Loading/LoadingIndicator";
import { getStoredUser } from "../../utils/auth";
import AssistantPanel from "../Assistant/AssistantPanel";
import {
  ASSISTANT_LIST_EVENT,
  clearList,
  loadList,
  notifyCartChanged,
} from "../Assistant/assistantApi";
import { useLanguage, formatPrice } from "../../i18n/language";

const Product = ({ isChecked, isToggle }) => {
  const { lang, t } = useLanguage();
  const [product, setProduct] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(null);
  const [foodPerPage] = useState(18);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Category");

  const [fatFilter, setFatFilter] = useState("all");
  const [saturatesFilter, setSaturatesFilter] = useState("all");
  const [sugarsFilter, setSugarsFilter] = useState("all");
  const [saltFilter, setSaltFilter] = useState("all");
  // A list that the shop assistant put on the page (AssistantPanel.js).
  const [assistantList, setAssistantList] = useState(loadList);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const onList = (event) => {
      setAssistantList(event.detail ?? null);
      setCurrentPage(1);
    };
    window.addEventListener(ASSISTANT_LIST_EVENT, onList);
    return () => window.removeEventListener(ASSISTANT_LIST_EVENT, onList);
  }, []);

  const dropAssistantList = () => {
    if (assistantList) clearList();
  };

  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");
    if (storedUser || token) {
      setLoggedIn(true);
    } else {
      setLoggedIn(false);
    }
  }, []);

  const assistantActive = Boolean(assistantList);

  useEffect(() => {
    if (assistantActive) return undefined; // the assistant's list is shown
    let ignore = false;
    const fetchProduct = async () => {
      try {
        setLoading(true);
        const response = await api.get("/product-with-nutrients", {
          params: {
            fat: fatFilter,
            saturates: saturatesFilter,
            sugars: sugarsFilter,
            salt: saltFilter,
            category: selectedCategory,
            currentPage: currentPage,
            limit: foodPerPage,
          },
        });
        if (ignore) return;
        setProduct(response.data.results);
        setTotalPages(response.data.totalPages);
        setSearchTerm("");
      } catch (error) {
        console.error("Error fetching products:", error);
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    fetchProduct();
    return () => {
      ignore = true;
    };
  }, [
    assistantActive,
    fatFilter,
    saltFilter,
    saturatesFilter,
    sugarsFilter,
    selectedCategory,
    currentPage,
    foodPerPage,
  ]);

  const handleAddToCart = async (product) => {
    try {
      const user = getStoredUser();
      const userId = user?.user_id;
      if (!user || !localStorage.getItem("token")) {
        setErrorMessage(t("cart.loginToAdd"));
        alert(t("cart.loginToAdd"));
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
      let message;
      if (error.response?.status === 401) {
        message = t("auth.sessionExpired");
      } else {
        message = t("cart.addError");
      }
      setErrorMessage(message);
      alert(message);
    }
  };

  // The assistant's list is paged here. The store's list is paged by the server.
  const shownItems = assistantList
    ? assistantList.products.slice(
        (currentPage - 1) * foodPerPage,
        currentPage * foodPerPage
      )
    : product;
  const pageCount = assistantList
    ? Math.max(1, Math.ceil(assistantList.products.length / foodPerPage))
    : totalPages;
  const searchResults = searchTerm
    ? shownItems.filter((productItem) =>
        (productItem.product_name ?? "")
          .toLowerCase()
          .includes(searchTerm.toLowerCase())
      )
    : shownItems;
  const currentFood = searchResults;

  const paginate = (pageNumber) => {
    setCurrentPage(pageNumber);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearchChange = (event) => {
    const term = event.target.value;
    setSearchTerm(term);
  };

  // The results follow the search box as the shopper types.
  const handleKeyDown = () => {};

  const handleSelectedCategory = (category) => {
    setSelectedCategory(category);
    dropAssistantList();
  };

  const truncate = (nameOfFood, maxLength) => {
    if (!nameOfFood) {
      return "";
    }
    if (nameOfFood.length <= maxLength) {
      return nameOfFood;
    }
    return nameOfFood.substr(0, maxLength) + "...";
  };

  const renderPaginationItems = () => {
    const maxPagesToShow = 5;
    const middlePage = Math.ceil(maxPagesToShow / 2);
    let startPage, endPage;

    if (pageCount <= maxPagesToShow) {
      startPage = 1;
      endPage = pageCount;
    } else if (currentPage <= middlePage) {
      startPage = 1;
      endPage = maxPagesToShow;
    } else if (currentPage + middlePage >= pageCount) {
      startPage = pageCount - maxPagesToShow + 1;
      endPage = pageCount;
    } else {
      startPage = currentPage - middlePage + 1;
      endPage = currentPage + middlePage - 1;
    }

    const items = [];
    for (let i = startPage; i <= endPage; i++) {
      items.push(
        <Pagination.Item
          key={i}
          active={i === currentPage}
          onClick={() => paginate(i)}
        >
          {i}
        </Pagination.Item>
      );
    }

    if (startPage !== 1) {
      items.unshift(<Pagination.Ellipsis key="startEllipsis" />);
    }

    if (endPage !== pageCount) {
      items.push(<Pagination.Ellipsis key="endEllipsis" />);
    }

    return items;
  };

  return (
    <>
      <div className="product d-flex flex-column align-items-center w-100 h-100 mb-5">
        <HeaderSub />

        <div
          className="product-items p-1 mx-auto d-flex gap-5"
          style={{ marginTop: "7rem" }}
        >
          <div className="select-items w-25">
            <Category
              onSelectCategory={handleSelectedCategory}
              selectedCategory={selectedCategory}
            />
            <div className="mb-4"></div>
            {isChecked && (
              <div className="w-100">
                <div className="w-100 d-flex justify-content-start mb-4">
                  <h3 className="text-left fs-4">{t("list.trafficLight")}</h3>
                </div>
                <div className="w-100 d-flex flex-column gap-2">
                  {[
                    { name: "fat", label: t("nutrient.fat"), state: fatFilter, setState: setFatFilter },
                    {
                      name: "saturated fat",
                      label: t("nutrient.saturatedFat"),
                      state: saturatesFilter,
                      setState: setSaturatesFilter,
                    },
                    {
                      name: "sugars",
                      label: t("nutrient.sugars"),
                      state: sugarsFilter,
                      setState: setSugarsFilter,
                    },
                    {
                      name: "salt",
                      label: t("nutrient.salt"),
                      state: saltFilter,
                      setState: setSaltFilter,
                    },
                  ].map(({ name, label: nutrientLabel, state, setState }) => (
                    <div key={name} className="w-100">
                      <label className="w-50 mb-2 fs-6">{nutrientLabel}:</label>
                      <div className="d-flex w-100 gap-1 flex-wrap">
                        {[
                          {
                            id: "all",
                            label: t("level.all"),
                            color: "secondary",
                            textColor: "black",
                          },
                          {
                            id: "low",
                            label: t("level.low"),
                            color: "success",
                            textColor: "white",
                          },
                          {
                            id: "medium",
                            label: t("level.medium"),
                            color: "warning",
                            textColor: "white",
                          },
                          {
                            id: "high",
                            label: t("level.high"),
                            color: "danger",
                            textColor: "white",
                          },
                        ].map(({ id, label, color, textColor }) => (
                          <div
                            key={id}
                            className={`w-auto bg-${color} rounded px-2 py-1 d-flex gap-1`}
                          >
                            <input
                              type="radio"
                              id={`${name.toLowerCase()}-${id}`}
                              name={name.toLowerCase()}
                              value={id}
                              checked={state === id}
                              onChange={() => {
                                setState(id);
                                dropAssistantList();
                              }}
                            />
                            <label
                              htmlFor={`${name.toLowerCase()}-${id}`}
                              style={{ fontWeight: "bold", color: textColor }}
                            >
                              {label}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="container-fluid">
            <div className="d-flex flex-wrap justify-content-between align-items-center search-container">
              <div className="nav-search">
                <div className="form-outline">
                  <MDBInput
                    type="text"
                    id="formTextExample1"
                    className="form-control"
                    aria-describedby="textExample1"
                    placeholder={t("list.searchPlaceholder")}
                    value={searchTerm}
                    onChange={handleSearchChange}
                    onKeyDown={handleKeyDown}
                  />
                  {searchTerm !== "" && (
                    <div className="search-results">
                      {searchResults.map((productItem) => (
                        <div
                          key={productItem.product_id}
                          className="search-item"
                        >
                          <Card.Body>
                            <Link
                              to={`/product-detail/${productItem.product_id}`}
                              className="search-link"
                            >
                              <p>{truncate(productItem.product_name, 50)}</p>
                            </Link>
                          </Card.Body>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div id="textExample1" className="form-text">
                  {t("list.searchHelp")}
                </div>
              </div>

              <div className="form-check form-switch">
                <input
                  className="form-check-input switch-input"
                  type="checkbox"
                  role="switch"
                  id="flexSwitchCheckChecked"
                  checked={isChecked}
                  onChange={isToggle}
                />
                <label
                  className="form-check-label"
                  htmlFor="flexSwitchCheckChecked"
                >
                  {t("list.showLabels")}
                </label>
              </div>
            </div>

            {assistantList && (
              <div className="ta-list-banner">
                <span>
                  <i className="fa-solid fa-wand-magic-sparkles" />{" "}
                  {t("list.banner", {
                    text: assistantList.texts?.[lang] ?? assistantList.text,
                    total: assistantList.total,
                    shown:
                      assistantList.total > assistantList.products.length
                        ? t("list.bannerShown", { count: assistantList.products.length })
                        : "",
                  })}
                </span>
                <button type="button" onClick={dropAssistantList}>
                  {t("list.showAll")}
                </button>
              </div>
            )}

            {loading && !assistantList ? (
              <LoadingIndicator />
            ) : (
              <Row className="g-4 mt-2 w-100 ta-product-grid">
                {currentFood.map((productItem) => (
                  <Col
                    key={productItem.product_id}
                    xs={12}
                    sm={12}
                    md={6}
                    lg={4}
                    className={`product-col`}
                  >
                    <Card
                      className={`card-product ${
                        !isChecked ? "no-traffic-light" : ""
                      }`}
                    >
                      <Link to={`/product-detail/${productItem.product_id}`}>
                        {productItem.img ? (
                          <Card.Img
                            variant="top"
                            src={productItem.img}
                            className="card-product-img"
                          />
                        ) : (
                          <div className="no-image-placeholder">
                            <span>{t("list.noImage")}</span>
                          </div>
                        )}
                        <Card.Body className="card-product-container">
                          <Card.Title
                            className="card-product-title"
                            title={productItem.product_name}
                          >
                            {truncate(productItem.product_name, 17)}
                          </Card.Title>
                          {formatPrice(productItem.price, lang) && (
                            <p className="card-product-price fw-bold mb-1">
                              {formatPrice(productItem.price, lang)}
                            </p>
                          )}
                          {isChecked && (
                            <TrafficLight
                              productId={productItem.product_id}
                              nutrients={productItem.nutrients}
                              showText={false}
                              mainPage={true}
                              showPerContainer={true}
                              theWidth="calc(203px + 3vw)"
                            />
                          )}
                        </Card.Body>
                      </Link>
                      <div className="d-flex justify-content-center mt-auto">
                        <Button
                          className="button-primary button-add-to-cart"
                          onClick={() => handleAddToCart(productItem)}
                          aria-label={t("list.addToCart")}
                          title={t("list.addToCart")}
                        >
                          <i className="fa-solid fa-cart-shopping"></i>
                        </Button>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </div>

        </div>

        <div style={{ marginTop: "6rem" }}>
          <Pagination style={{ display: "flex", justifyContent: "flex-end" }}>
            <Pagination.First onClick={() => paginate(1)} />
            <Pagination.Prev
              onClick={() => paginate(Math.max(1, currentPage - 1))}
            />
            {renderPaginationItems()}
            <Pagination.Next
              onClick={() => paginate(Math.min(currentPage + 1, pageCount))}
            />
            <Pagination.Last onClick={() => paginate(pageCount)} />
          </Pagination>
        </div>
      </div>
      <AssistantPanel page={{ type: "list", category: selectedCategory }} />
      <Footer />
    </>
  );
};

export default Product;

