// The shop's language: "en" (the default) or "vi". The switch in the top bar
// (LanguageSwitch.js) sets it. It is kept in localStorage "lang", and the shop
// assistant sends it with each question, so the assistant answers in the same
// language (server/assistant/i18n.js).
import { useCallback, useEffect, useState } from "react";
import { STRINGS, GROUP_NAMES_VI } from "./strings";

export const LANGUAGE_CHANGED_EVENT = "language-changed";
const KEY = "lang";

// The name of each language in that language, as the switch shows it.
export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "vi", name: "Tiếng Việt" },
];

export const getLanguage = () => {
  try {
    return localStorage.getItem(KEY) === "vi" ? "vi" : "en";
  } catch (error) {
    return "en";
  }
};

export const setLanguage = (lang) => {
  const value = lang === "vi" ? "vi" : "en";
  try {
    localStorage.setItem(KEY, value);
  } catch (error) {
    console.warn("Could not save the language", error);
  }
  document.documentElement.lang = value;
  window.dispatchEvent(new Event(LANGUAGE_CHANGED_EVENT));
};

// The text of key in lang, with {name} filled from vars. English is the
// fallback for a key that has no Vietnamese text.
export const translate = (lang, key, vars) => {
  const text = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] ?? match));
};

// Food groups (category.level_0) as the shop shows them. Only the usual
// spellings have Vietnamese names; the few slug spellings of the data
// ("sugary-snacks") stay as they are, as they do in English.
export const groupLabel = (group, lang) => (lang === "vi" ? GROUP_NAMES_VI[group] ?? group : group);

// Whole numbers (kcal, counts) without a thousands separator in Vietnamese,
// where "1.990" and "1,990" can both be read as decimals.
export const formatWhole = (n, lang) => {
  if (n == null || Number.isNaN(Number(n))) return "?";
  return lang === "vi" ? String(Math.round(Number(n))) : Number(n).toLocaleString("en-US");
};

export const formatPrice = (price, lang) => {
  const amount = Number(price?.amount);
  if (!price || price.amount == null || !Number.isFinite(amount)) return "";
  const currency = typeof price.currency === "string" ? price.currency : "";
  try {
    return new Intl.NumberFormat(lang === "vi" ? "vi-VN" : "en-GB", {
      style: "currency",
      currency,
    }).format(amount);
  } catch (error) {
    return `${amount.toFixed(2)} ${currency}`.trim();
  }
};

// Re-renders on a change of language in this tab (setLanguage) and in other
// tabs (the "storage" event).
export const useLanguage = () => {
  const [lang, setLang] = useState(getLanguage);

  useEffect(() => {
    const update = () => setLang(getLanguage());
    window.addEventListener(LANGUAGE_CHANGED_EVENT, update);
    window.addEventListener("storage", update);
    update();
    return () => {
      window.removeEventListener(LANGUAGE_CHANGED_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  return { lang, t };
};
