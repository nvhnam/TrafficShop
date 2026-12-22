import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Offcanvas from "react-bootstrap/Offcanvas";
import { api } from "../../utils/api";
import Footer from "../Home/Footer";
import HeaderSub from "../Home/HeaderSub";
import AssistantPanel from "../Assistant/AssistantPanel";
import {
  ASSISTANT_LIST_EVENT,
  clearList,
  loadList,
} from "../Assistant/assistantApi";
import { formatWhole, useLanguage } from "../../i18n/language";
import Category from "./Category";
import ColourFilter, { LEVELS, NUTRIENT_FILTERS } from "./ColourFilter";
import Pager from "./Pager";
import ProductCard, { ProductCardSkeleton } from "./ProductCard";
import "./Product.css";

const FOOD_PER_PAGE = 18;
const SEARCH_LIMIT = 10000;
const SEARCH_DELAY_MS = 300;

const Product = ({ isChecked, isToggle }) => {
  const { lang, t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  // A list that the shop assistant put on the page (AssistantPanel.js).
  const [assistantList, setAssistantList] = useState(loadList);

  const query = params.get("q") ?? "";
  const [searchText, setSearchText] = useState(query);
  const sentQuery = useRef(query);
  const selectedCategory = params.get("category") || "Category";
  const currentPage = Math.max(1, parseInt(params.get("page"), 10) || 1);
  const levelOf = (name) =>
    isChecked && LEVELS.includes(params.get(name)) ? params.get(name) : "all";
  const fat = levelOf("fat");
  const saturates = levelOf("saturates");
  const sugars = levelOf("sugars");
  const salt = levelOf("salt");
  const filters = { fat, saturates, sugars, salt };
  const activeFilters = NUTRIENT_FILTERS.filter(
    ({ name }) => filters[name] !== "all"
  );

  const update = useCallback(
    (changes) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.delete("page");
          Object.entries(changes).forEach(([key, value]) => {
            if (value) next.set(key, value);
            else next.delete(key);
          });
          return next;
        },
        { replace: true }
      ),
    [setParams]
  );

  useEffect(() => {
    const onList = (event) => {
      setAssistantList(event.detail ?? null);
      if (event.detail) {
        setSearchText("");
        update({ q: null });
      }
    };
    window.addEventListener(ASSISTANT_LIST_EVENT, onList);
    return () => window.removeEventListener(ASSISTANT_LIST_EVENT, onList);
  }, [update]);

  useEffect(() => {
    if (query === sentQuery.current) return;
    sentQuery.current = query;
    setSearchText(query);
  }, [query]);

  useEffect(() => {
    const text = searchText.trim();
    if (text === query) return undefined;
    const timer = setTimeout(() => {
      sentQuery.current = text;
      update({ q: text });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText, query, update]);

  const assistantActive = Boolean(assistantList);
  const searching = query !== "";
  const serverPage = searching ? 1 : currentPage;

  useEffect(() => {
    if (assistantActive) return undefined;
    let ignore = false;
    setLoading(true);
    setFailed(false);
    api
      .get("/product-with-nutrients", {
        params: {
          fat,
          saturates,
          sugars,
          salt,
          category: selectedCategory,
          currentPage: serverPage,
          limit: searching ? SEARCH_LIMIT : FOOD_PER_PAGE,
        },
      })
      .then((response) => {
        if (ignore) return;
        setProducts(response.data.results ?? []);
        setTotalPages(response.data.totalPages);
      })
      .catch((error) => {
        console.error("Error fetching products:", error);
        if (!ignore) setFailed(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [
    assistantActive,
    fat,
    saturates,
    sugars,
    salt,
    selectedCategory,
    serverPage,
    searching,
    attempt,
  ]);

  const source = assistantList ? assistantList.products : products;
  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return source;
    return source.filter((item) => {
      const name = (item.product_name ?? "").toLowerCase();
      return words.every((word) => name.includes(word));
    });
  }, [source, query]);

  const pagedHere = assistantActive || searching;
  const pageCount = pagedHere
    ? Math.max(1, Math.ceil(matches.length / FOOD_PER_PAGE))
    : totalPages;
  const shown = pagedHere
    ? matches.slice(
        (currentPage - 1) * FOOD_PER_PAGE,
        currentPage * FOOD_PER_PAGE
      )
    : matches;
  const busy = loading && !assistantActive;
  const broken = failed && !assistantActive;

  const dropAssistantList = () => {
    if (assistantList) clearList();
  };

  const selectCategory = (category) => {
    update({ category: category === "All" ? null : category });
    dropAssistantList();
  };

  const selectLevel = (name, level) => {
    update({ [name]: level === "all" ? null : level });
    dropAssistantList();
  };

  const clearFilters = () => {
    update({ fat: null, saturates: null, sugars: null, salt: null });
    dropAssistantList();
  };

  const showAll = () => {
    setSearchText("");
    update({
      q: null,
      category: null,
      fat: null,
      saturates: null,
      sugars: null,
      salt: null,
    });
    dropAssistantList();
  };

  const paginate = (page) => {
    update({ page: page > 1 ? String(page) : null });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderResults = () => {
    if (broken) {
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
    if (busy) {
      return (
        <div className="ts-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      );
    }
    if (shown.length === 0) {
      return (
        <div className="ts-empty">
          <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
          <h2>{t("list.noResults")}</h2>
          <p>{t("list.noResultsHelp")}</p>
          <button type="button" className="ts-btn" onClick={showAll}>
            {t("list.showAll")}
          </button>
        </div>
      );
    }
    return (
      <>
        <div className="ts-grid">
          {shown.map((item) => (
            <ProductCard
              key={item.product_id}
              product={item}
              showLabel={isChecked}
            />
          ))}
        </div>
        <Pager current={currentPage} count={pageCount} onChange={paginate} />
      </>
    );
  };

  return (
    <>
      <HeaderSub />
      <main id="main" className="ts-main ts-container ts-shop">
        <h1 className="visually-hidden">{t("list.title")}</h1>

        <div className="ts-toolbar">
          <div className="ts-search" role="search">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={t("list.searchPlaceholder")}
              aria-label={t("list.search")}
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText("")}
                aria-label={t("list.clearSearch")}
              >
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            )}
          </div>
          <label className="ts-switch">
            <input
              type="checkbox"
              role="switch"
              checked={isChecked}
              onChange={isToggle}
            />
            {t("list.showLabels")}
          </label>
          {isChecked && (
            <button
              type="button"
              className="ts-btn ts-btn--ghost ts-filter-button"
              onClick={() => setShowFilters(true)}
            >
              <i className="fa-solid fa-sliders" aria-hidden="true" />
              {t("list.filters")}
              {activeFilters.length > 0 && <b>{activeFilters.length}</b>}
            </button>
          )}
        </div>

        <Category
          onSelectCategory={selectCategory}
          selectedCategory={selectedCategory}
        />

        <div className={`ts-shop-body ${isChecked ? "has-filter" : ""}`}>
          {isChecked && (
            <Offcanvas
              show={showFilters}
              onHide={() => setShowFilters(false)}
              responsive="lg"
              placement="bottom"
              className="ts-shop-filter"
              aria-label={t("list.filters")}
            >
              <Offcanvas.Header closeButton closeLabel={t("ta.close")}>
                <Offcanvas.Title as="p">{t("list.filters")}</Offcanvas.Title>
              </Offcanvas.Header>
              <Offcanvas.Body>
                <ColourFilter
                  filters={filters}
                  active={activeFilters.length > 0}
                  onChange={selectLevel}
                  onClear={clearFilters}
                />
                <button
                  type="button"
                  className="ts-btn ts-shop-filter-done"
                  onClick={() => setShowFilters(false)}
                >
                  {t("list.showResults")}
                </button>
              </Offcanvas.Body>
            </Offcanvas>
          )}

          <section className="ts-shop-list" aria-busy={busy}>
            {assistantList && (
              <div className="ta-list-banner">
                <span>
                  <i
                    className="fa-solid fa-wand-magic-sparkles"
                    aria-hidden="true"
                  />{" "}
                  {t(assistantList.total === 1 ? "list.bannerOne" : "list.banner", {
                    text: assistantList.texts?.[lang] ?? assistantList.text,
                    total: assistantList.total,
                    shown:
                      assistantList.total > assistantList.products.length
                        ? t("list.bannerShown", {
                            count: assistantList.products.length,
                          })
                        : "",
                  })}
                </span>
                <button type="button" onClick={showAll}>
                  {t("list.showAll")}
                </button>
              </div>
            )}

            {!assistantList && activeFilters.length > 0 && (
              <div className="ts-active-filters">
                {activeFilters.map(({ name, labelKey }) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => selectLevel(name, "all")}
                  >
                    <span
                      className={`ts-dot ts-dot--${filters[name]}`}
                      aria-hidden="true"
                    />
                    {t(labelKey)}: {t(`level.${filters[name]}`)}
                    <i className="fa-solid fa-xmark" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            <p className="ts-count" role="status">
              {searching &&
                !busy &&
                !broken &&
                (matches.length === 1
                  ? t("list.resultOne")
                  : t("list.results", {
                      count: formatWhole(matches.length, lang),
                    }))}
            </p>

            {renderResults()}
          </section>
        </div>
      </main>
      <AssistantPanel page={{ type: "list", category: selectedCategory }} />
      <Footer />
    </>
  );
};

export default Product;
