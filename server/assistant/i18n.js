// The assistant's two languages: English (the default) and Vietnamese. The
// client sends lang with each request; it follows the language switch in the
// shop's top bar (client/src/i18n/). Product names, brands and ingredients stay
// as they are in the data. Numbers keep a dot for decimals and no thousands
// separator in both languages, so that the reply checker reads them one way.
import { groupKey } from "./catalogue.js";

export const LANGS = ["en", "vi"];
export const normalizeLang = (value) => (value === "vi" ? "vi" : "en");

// The food groups of the data (category.level_0), by groupKey. The client
// shows the same names (client/src/i18n/strings.js).
const GROUPS_VI = {
  beverages: "Đồ uống",
  "cereals and potatoes": "Ngũ cốc và khoai tây",
  "composite foods": "Món ăn chế biến sẵn",
  "fat and sauces": "Chất béo và nước sốt",
  "fish meat eggs": "Cá, thịt, trứng",
  "fruits and vegetables": "Rau củ và trái cây",
  "milk and dairy products": "Sữa và sản phẩm từ sữa",
  others: "Khác",
  "salty snacks": "Đồ ăn vặt mặn",
  "sugary snacks": "Đồ ăn vặt ngọt",
};

export const groupName = (group, lang) =>
  lang === "vi" && typeof group === "string" ? GROUPS_VI[groupKey(group)] ?? group : group;

// Nutrient names in sentences (lower case) and at the start of a line.
export const NUTRIENT_WORDS = {
  en: { fat: "fat", saturates: "saturates", sugars: "sugars", salt: "salt" },
  vi: { fat: "chất béo", saturates: "chất béo bão hòa", sugars: "đường", salt: "muối" },
};
export const NUTRIENT_TITLES = {
  en: { fat: "Fat", saturates: "Saturates", sugars: "Sugars", salt: "Salt" },
  vi: { fat: "Chất béo", saturates: "Chất béo bão hòa", sugars: "Đường", salt: "Muối" },
};

// The label colours. The Vietnamese words are those of a traffic light, and
// the reply checker reads them (assistant/checker.js).
export const COLOUR_WORDS = {
  en: { green: "green", amber: "amber", red: "red" },
  vi: { green: "xanh", amber: "vàng", red: "đỏ" },
};

export const colourWord = (colour, lang) => COLOUR_WORDS[normalizeLang(lang)][colour] ?? colour;

// "a, b and c" in either language.
export const listOf = (xs, lang = "en") => {
  const and = lang === "vi" ? "và" : "and";
  return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs.at(-1)}`;
};
