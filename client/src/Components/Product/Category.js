import React, { useState, useEffect } from "react";
import { api } from "../../utils/api";
import { Dropdown } from "rsuite";
import { groupLabel, useLanguage } from "../../i18n/language";

const Category = ({ onSelectCategory, selectedCategory }) => {
  const [categories, setCategories] = useState([]);
  const { lang, t } = useLanguage();

  // The values stay the data's English names ("Category" before any choice,
  // "All", or a food group); only the text on the screen is translated.
  const shownName = (value) => {
    if (value === "Category") return t("category.title");
    if (value === "All") return t("category.all");
    return groupLabel(value, lang);
  };

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await api.get("/categories"
        );
        const uniqueCategories = getUniqueCategories(response.data);
        setCategories(uniqueCategories);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };

    fetchCategories();
  }, []);

  const handleCategorySelect = (level0) => {
    onSelectCategory(level0);
  };

  const getUniqueCategories = (data) => {
    const uniqueCategorySet = new Set();
    const uniqueCategories = data.filter((item) => {
      if (!uniqueCategorySet.has(item.level_0)) {
        uniqueCategorySet.add(item.level_0);
        return true;
      }
      return false;
    });

    return [{ level_0: "All" }, ...uniqueCategories];
  };

  const renderLevel0Dropdowns = (categories) => {
    if (!categories || categories.length === 0) {
      return null;
    }

    return categories.map((category, index) => (
      <Dropdown.Item
        key={index}
        onClick={() => handleCategorySelect(category.level_0)}
      >
        {shownName(category.level_0)}
      </Dropdown.Item>
    ));
  };

  return (
    <Dropdown title={shownName(selectedCategory)} trigger="hover">
      {renderLevel0Dropdowns(categories)}
    </Dropdown>
  );
};

export default Category;
