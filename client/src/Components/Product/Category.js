import React, { useState, useEffect } from "react";
import { api } from "../../utils/api";
import { groupLabel, useLanguage } from "../../i18n/language";
import "./Category.css";

const ICONS = {
  All: "fa-basket-shopping",
  Beverages: "fa-mug-hot",
  "Cereals and potatoes": "fa-wheat-awn",
  "Composite foods": "fa-bowl-food",
  "Fat and sauces": "fa-bottle-droplet",
  "Fish Meat Eggs": "fa-fish",
  "Fruits and vegetables": "fa-carrot",
  "Milk and dairy products": "fa-cheese",
  "Salty snacks": "fa-cookie-bite",
  "Sugary snacks": "fa-candy-cane",
};

const Category = ({ onSelectCategory, selectedCategory }) => {
  const [categories, setCategories] = useState([]);
  const { lang, t } = useLanguage();
  const selected = selectedCategory === "Category" ? "All" : selectedCategory;

  useEffect(() => {
    let ignore = false;
    api
      .get("/categories")
      .then((response) => {
        if (ignore) return;
        setCategories([
          ...new Set(response.data.map((item) => item.level_0).filter(Boolean)),
        ]);
      })
      .catch((error) => console.error("Error fetching categories:", error));
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div className="ts-groups" role="group" aria-label={t("list.categories")}>
      {["All", ...categories].map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === selected}
          onClick={() => onSelectCategory(value)}
        >
          <i
            className={`fa-solid ${ICONS[value] ?? "fa-box-open"}`}
            aria-hidden="true"
          />
          {value === "All" ? t("category.all") : groupLabel(value, lang)}
        </button>
      ))}
    </div>
  );
};

export default Category;
