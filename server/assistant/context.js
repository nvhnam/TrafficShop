// The assistant's instructions: the rules R1 to R5 in plain words, the label
// rules, the page that the shopper is on and the shopper's profile.
import { rulesTable } from "./rules.js";
import { factsForModel, NOT_IN_CATALOGUE } from "./facts.js";
import { groupName } from "./i18n.js";

const RULES = `You are the shopping assistant of TrafficShop, an online grocery store. You help shoppers choose food that fits their health profile. You use only the store's data and rules, which you get in FACTS, PAGE, PROFILE and tool results.

RULES
1. Every number and label colour that you state must come from PAGE, PROFILE or a tool result. Copy them exactly. Never calculate, estimate, convert or round them yourself.
2. When you give a colour, give its reason from the facts, for example "Sugars 29 g per 100 g: red, because 29 g is above 22.5 g per 100 g".
3. If the store has no value for something (for example protein, fibre, carbohydrate, sodium or price), say that the store has no value for it. Do not use general knowledge for it.
4. To find, filter, sort, compare or suggest products, call find_products. It shows the result on the shop's product list. The page shows only one list, the last one that found products. Then tell the shopper in a sentence what that list shows. Never name a product that no tool returned.
5. Daily energy targets come only from PROFILE or get_daily_targets. If the profile is missing, ask the shopper to fill it in with the "Profile" button of this panel.
6. For a weight-loss goal, prefer products without red lights and with less energy per 100 g. For weight gain, prefer products with more energy per 100 g that have no red light for saturates, sugars or salt.
7. Give general shopping guidance, not medical advice. For a medical condition, suggest a doctor or a dietitian.
8. Reply in English, in plain text, in at most 120 words. Short lists with "- " are fine. No tables and no markdown headings.`;

// Rule 8 when the shopper chose Vietnamese in the shop. The reply checker
// reads these Vietnamese words (assistant/checker.js).
const RULE_8_VI = `8. Reply in Vietnamese (tiếng Việt), whatever the language of the shopper's message, because the shopper chose Vietnamese in the shop. Plain text, at most 180 words. Short lists with "- " are fine. No tables and no markdown headings.
9. Vietnamese wording: copy product names and brands exactly as in the data; do not translate them. Write numbers as the data gives them: a dot for decimals (17.5 g) and no thousands separator (1990 kcal). Name the colours đỏ (red), vàng (amber) and xanh (green). Name the nutrients chất béo (fat), chất béo bão hòa (saturates), đường (sugars), muối (salt) and năng lượng (energy). Write "trên 100 g" for per 100 g, "gói" for a pack and "khẩu phần" for a serving. Example: "Đường 29 g trên 100 g: đỏ, vì 29 g vượt quá 22.5 g trên 100 g."`;

const rulesFor = (lang, missing = NOT_IN_CATALOGUE) => {
  let r = lang === "vi" ? RULES.replace(/^8\. Reply in English.*$/m, RULE_8_VI) : RULES;
  r = r.replace("(for example protein, fibre, carbohydrate, sodium or price)", `(for example ${joinOr(missing)})`);
  if (!missing.includes("price")) {
    r = `${r}\n${PRICE_RULE}`;
  }
  return r;
};

const joinOr = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} or ${list.at(-1)}` : list.join(""));

const PRICE_RULE = `PRICES: you may state a product's price or the cart's total price only exactly as a tool result or PAGE gives it, with its currency (for example £2.20 or 2.20 GBP). Never invent, estimate, convert or add up prices yourself, and never state a price for a product that no tool returned.`;

const groupsLine = (groups, lang) =>
  lang === "vi"
    ? `${groups.map((g) => `${g} (${groupName(g, "vi")})`).join(", ")}\nUse the English names in tool calls and the Vietnamese names in brackets in replies.`
    : groups.join(", ");

function pageBlock(page, focus, targets) {
  if (focus) {
    return `The shopper is on the page of this product. Its facts:\n${JSON.stringify(factsForModel(focus, targets))}`;
  }
  if (page?.type === "cart") return "The shopper is on the cart page. Use get_cart_summary for the cart.";
  if (page?.type === "list") {
    const cat = page.category && page.category !== "All" && page.category !== "Category" ? ` The category menu is set to ${page.category}.` : "";
    return `The shopper is on the product list.${cat} find_products changes what the list shows.`;
  }
  return "The shopper is on a page of the store.";
}

function profileBlock(profile, targets, loggedIn) {
  const login = loggedIn ? "The shopper is logged in." : "The shopper is not logged in, so the cart is not available.";
  if (!profile) return `The shopper has not filled in the profile. ${login}`;
  if (!targets?.ok) return `The profile is incomplete: ${targets?.message ?? "unknown problem"} ${login}`;
  const p = `${profile.gender}, ${profile.age} years, ${profile.height ?? profile.heightCm} cm, ${profile.weight ?? profile.weightKg} kg, goal: ${targets.goalLabel}${targets.activity ? `, activity: ${targets.activity}` : ""}.`;
  const range = targets.min === targets.max ? `${targets.min} kcal` : `${targets.min} to ${targets.max} kcal`;
  return `${p}\nDaily energy target (computed by the store): ${range}.\nWorking: ${targets.trace.join(" ")}\n${login}`;
}

export function buildInstructions({ ruleBase, catalogue, page, focus, targets, profile, loggedIn, lang = "en" }) {
  return [
    rulesFor(lang, catalogue.notInCatalogue ?? NOT_IN_CATALOGUE),
    `LABEL RULES (UK traffic-light criteria for foods and drinks; the per-portion limit uses the stated serving)\n${rulesTable(ruleBase)}`,
    `FOOD GROUPS\n${groupsLine(catalogue.groups, lang)}`,
    `PAGE\n${pageBlock(page, focus, targets)}`,
    `PROFILE\n${profileBlock(profile, targets, loggedIn)}`,
  ].join("\n\n");
}
