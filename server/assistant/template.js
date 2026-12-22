// Replies written from the facts alone (R3, R4). The assistant uses them when
// a draft reply fails the checker twice. lang "vi" gives the same facts in
// Vietnamese, with the words that the reply checker reads (assistant/checker.js).
import { NUTRIENTS, NAMES, fmt } from "./rules.js";
import { NUTRIENT_TITLES, NUTRIENT_WORDS, colourWord, groupName } from "./i18n.js";

const why = (light) => {
  const t = light.thresholds;
  const u = light.unit;
  if (light.rule === "high-per-100") return `above ${fmt(t.high)} ${u}`;
  if (light.rule === "high-per-portion") return `a ${fmt(light.serving)} ${light.ref} serving has ${fmt(light.portion)} ${u}, above ${fmt(t.highPortion)} ${u} per portion`;
  if (light.rule === "medium-per-100") return `above ${fmt(t.low)} ${u}, not above ${fmt(t.high)} ${u}`;
  return `not above ${fmt(t.low)} ${u}`;
};

const whyVi = (light) => {
  const t = light.thresholds;
  const u = light.unit;
  if (light.rule === "high-per-100") return `trên ${fmt(t.high)} ${u}`;
  if (light.rule === "high-per-portion") return `một khẩu phần ${fmt(light.serving)} ${light.ref} có ${fmt(light.portion)} ${u}, trên ${fmt(t.highPortion)} ${u} mỗi khẩu phần`;
  if (light.rule === "medium-per-100") return `trên ${fmt(t.low)} ${u}, không quá ${fmt(t.high)} ${u}`;
  return `không quá ${fmt(t.low)} ${u}`;
};

// The values that the catalogue does not have, in Vietnamese.
const MISSING_VI = {
  "pack size": "kích cỡ gói",
  "serving size": "kích cỡ khẩu phần",
  energyKj: "năng lượng (kJ)",
  energyKcal: "năng lượng (kcal)",
  protein: "chất đạm",
  fibre: "chất xơ",
  carbohydrate: "carbohydrate",
  sodium: "natri",
  price: "giá",
  ...NUTRIENT_WORDS.vi,
};
const missingVi = (key) => MISSING_VI[key] ?? key;

const missingLine = (facts) => {
  const lines = [];
  if (facts.missing.length) lines.push(`The catalogue has no value for: ${facts.missing.join(", ")}.`);
  lines.push(`The catalogue has no values for ${facts.notInCatalogue.slice(0, -1).join(", ")} or ${facts.notInCatalogue.at(-1)}.`);
  return lines.join(" ");
};

const missingLineVi = (facts) => {
  const lines = [];
  if (facts.missing.length) lines.push(`Dữ liệu của cửa hàng không có giá trị cho: ${facts.missing.map(missingVi).join(", ")}.`);
  const others = facts.notInCatalogue.map(missingVi);
  lines.push(`Dữ liệu của cửa hàng không có ${others.slice(0, -1).join(", ")} hoặc ${others.at(-1)}.`);
  return lines.join(" ");
};

export function replyFromFacts(facts, lang = "en") {
  if (lang === "vi") return replyFromFactsVi(facts);
  const ref = facts.unit; // g, or ml for drinks
  const lines = [`${facts.name} (${facts.group}). Values per 100 ${ref}, with the colour of the store's label:`];
  for (const n of NUTRIENTS) {
    const l = facts.lights[n];
    lines.push(l.colour ? `- ${NAMES[n]}: ${fmt(facts.per100[n])} g, ${l.colour} (${why(l)}).` : `- ${NAMES[n]}: no value in the catalogue.`);
  }
  if (facts.per100.energyKcal != null) {
    let e = `Energy: ${Math.round(facts.per100.energyKcal)} kcal per 100 ${ref}.`;
    if (facts.pack && facts.energy.pack.kcal != null) e += ` One pack of ${fmt(facts.pack.value)} ${facts.pack.unit} has ${facts.energy.pack.kcal} kcal.`;
    lines.push(e);
  }
  if (facts.price) lines.push(`Price: ${facts.price.amount.toFixed(2)} ${facts.price.currency}.`);
  lines.push(missingLine(facts));
  return lines.join("\n");
}

function replyFromFactsVi(facts) {
  const ref = facts.unit;
  const lines = [`${facts.name} (${groupName(facts.group, "vi")}). Giá trị trên 100 ${ref}, kèm màu trên nhãn của cửa hàng:`];
  for (const n of NUTRIENTS) {
    const l = facts.lights[n];
    const name = NUTRIENT_TITLES.vi[n];
    lines.push(
      l.colour
        ? `- ${name}: ${fmt(facts.per100[n])} g, ${colourWord(l.colour, "vi")} (${whyVi(l)}).`
        : `- ${name}: dữ liệu của cửa hàng không có giá trị.`
    );
  }
  if (facts.per100.energyKcal != null) {
    let e = `Năng lượng: ${Math.round(facts.per100.energyKcal)} kcal trên 100 ${ref}.`;
    if (facts.pack && facts.energy.pack.kcal != null) {
      e += ` Một ${facts.pack.unit === "ml" ? "chai" : "gói"} ${fmt(facts.pack.value)} ${facts.pack.unit} có ${facts.energy.pack.kcal} kcal.`;
    }
    lines.push(e);
  }
  if (facts.price) lines.push(`Giá: ${facts.price.amount.toFixed(2)} ${facts.price.currency}.`);
  lines.push(missingLineVi(facts));
  return lines.join("\n");
}

const coloursOf = (facts, lang = "en") =>
  NUTRIENTS.map((n) =>
    lang === "vi"
      ? `${NUTRIENT_WORDS.vi[n]} ${facts.lights[n].colour ? colourWord(facts.lights[n].colour, "vi") : "không có giá trị"}`
      : `${NAMES[n].toLowerCase()} ${facts.lights[n].colour ?? "no value"}`
  ).join(", ");

export function listReply(found, lang = "en") {
  if (!found.total) return found.message;
  const vi = lang === "vi";
  const lines = [
    vi
      ? `Có ${found.total} sản phẩm phù hợp: ${found.text} Danh sách sản phẩm của cửa hàng đang hiển thị chúng.`
      : `${found.total} products match: ${found.text} They are on the shop list now.`,
  ];
  for (const f of found.top.slice(0, 3)) lines.push(`- ${f.name}: ${coloursOf(f, lang)}.`);
  return lines.join("\n");
}

export function targetsReply(targets, lang = "en") {
  const vi = lang === "vi";
  if (!targets?.ok) {
    return targets?.message ?? (vi ? "Bạn hãy điền hồ sơ sức khỏe để tôi tính được mục tiêu năng lượng mỗi ngày." : "Please fill in your profile, so that I can compute your daily targets.");
  }
  if (vi) {
    const range = targets.min === targets.max ? `${targets.min} kcal` : `${targets.min} đến ${targets.max} kcal`;
    return [`Mục tiêu năng lượng mỗi ngày của bạn là ${range}.`, ...targets.trace].join("\n");
  }
  const range = targets.min === targets.max ? `${targets.min} kcal` : `${targets.min} to ${targets.max} kcal`;
  return [`Your daily energy target is ${range}.`, ...targets.trace].join("\n");
}

export function cartReply(summary, lang = "en") {
  if (lang === "vi") return cartReplyVi(summary);
  if (!summary) return "Please log in, so that I can see your cart.";
  if (!summary.units) return "Your cart is empty.";
  const lines = [`Your cart has ${summary.units} items. Their packs hold ${summary.energyOfPacksKcal} kcal in total.`];
  if (summary.dailyTarget) lines.push(`That is ${summary.shareOfDailyMaximumPercent}% of your daily maximum of ${summary.dailyTarget.max} kcal.`);
  const light = NUTRIENTS.map((n) => `${NAMES[n].toLowerCase()} ${summary.cartLight.nutrients[n].colour ?? "no value"}`).join(", ");
  lines.push(`The traffic light for the whole cart: ${light}.`);
  if (summary.energyMissingFor.length) lines.push(`The catalogue has no pack size or energy for: ${summary.energyMissingFor.join(", ")}.`);
  return lines.join("\n");
}

function cartReplyVi(summary) {
  if (!summary) return "Bạn hãy đăng nhập để tôi xem được giỏ hàng của bạn.";
  if (!summary.units) return "Giỏ hàng của bạn đang trống.";
  const lines = [`Giỏ hàng của bạn có ${summary.units} món. Các gói này có tổng cộng ${summary.energyOfPacksKcal} kcal.`];
  if (summary.dailyTarget) {
    lines.push(`Con số này bằng ${summary.shareOfDailyMaximumPercent}% mức tối đa mỗi ngày của bạn (${summary.dailyTarget.max} kcal).`);
  }
  const light = NUTRIENTS.map((n) => {
    const c = summary.cartLight.nutrients[n].colour;
    return `${NUTRIENT_WORDS.vi[n]} ${c ? colourWord(c, "vi") : "không có giá trị"}`;
  }).join(", ");
  lines.push(`Đèn giao thông cho cả giỏ hàng: ${light}.`);
  if (summary.energyMissingFor.length) {
    lines.push(`Dữ liệu của cửa hàng không có kích cỡ gói hoặc năng lượng của: ${summary.energyMissingFor.join(", ")}.`);
  }
  return lines.join("\n");
}

// The reply when the checker stops two drafts: the facts of what the tools
// returned, most specific first.
export function fallbackReply({ focus, found, targets, cart }, lang = "en") {
  if (found) return listReply(found, lang);
  if (cart) return cartReply(cart, lang);
  if (focus) return replyFromFacts(focus, lang);
  if (targets) return targetsReply(targets, lang);
  return lang === "vi"
    ? "Xin lỗi, tôi chưa đối chiếu được câu trả lời với dữ liệu của cửa hàng. Bạn hãy hỏi về một sản phẩm, mục tiêu năng lượng hoặc giỏ hàng của bạn."
    : "Sorry, I could not check my answer against the store's data. Please ask about a product, your targets or your cart.";
}
