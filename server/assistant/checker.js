// R3. Check each reply. The checker takes every number and colour from a draft
// reply and compares it with the facts that the tools returned (assistant/facts.js).
// It checks claims with a number or a label colour. It does not judge advice
// without numbers or colours. A claim that it cannot tie to a fact counts as a problem.
// checkReply checks the claims about one product, with extra names to mask.
// checkGrounded extends it to the replies of the shop assistant: several
// products, the daily targets and the cart.
// lang "vi" reads Vietnamese replies with the words of rule 9 in
// assistant/context.js (VI below). The English words are in EN.

const PACK_WORDS = "pack|packet|package|container|bag|box|bottle|can|jar|tub|tin|carton";
const NUTRIENT_PATTERNS = [
  // Order matters: "saturated fat" must become saturates, not fat.
  ["saturates", /\b(?:saturates|saturated fats?|saturated fatty acids|sat\.? fats?)\b/gi, "label"],
  ["fat", /\b(?:total fats?|fats?)\b/gi, "label"],
  ["sugars", /\b(?:total sugars|sugars?)\b/gi, "label"],
  ["salt", /\bsalt\b/gi, "label"],
  ["energy", /\b(?:energy|calories|calorie|kilocalories|kilojoules)\b/gi, "energy"],
  ["protein", /\bproteins?\b/gi, "other"],
  ["fibre", /\b(?:dietary )?fib(?:re|er)s?\b/gi, "other"],
  ["carbohydrate", /\b(?:carbohydrates?|carbs?)\b/gi, "other"],
  ["sodium", /\bsodium\b/gi, "other"],
  ["cholesterol", /\bcholesterol\b/gi, "other"],
  ["vitamins", /\bvitamins?\b/gi, "other"],
  ["minerals", /\b(?:calcium|iron|potassium|magnesium|zinc)\b/gi, "other"],
];
const NUMBER = new RegExp(
  "(?<![\\w.,])(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:[.,]\\d+)?)\\s?" +
    "(%|percent\\b|kcal\\b|kilocalories\\b|calories\\b|kj\\b|kilojoules\\b|mg\\b|milligrams?\\b|" +
    "grams?\\b|gr\\b|g\\b|ml\\b|millilit(?:re|er)s?\\b|lit(?:re|er)s?\\b|l\\b)",
  "gi"
);
const UNIT = {
  "%": "%", percent: "%", kcal: "kcal", kilocalories: "kcal", calories: "kcal",
  kj: "kj", kilojoules: "kj", mg: "mg", milligram: "mg", milligrams: "mg",
  g: "g", gr: "g", gram: "g", grams: "g", ml: "ml", l: "l",
};
const unitOf = (u) => {
  const k = u.toLowerCase();
  if (UNIT[k]) return UNIT[k];
  if (k.startsWith("millilit")) return "ml";
  if (k.startsWith("lit")) return "l";
  return k;
};
const COLOUR = /\b(red|amber|yellow|orange|green|high|medium|moderate|low)\b/gi;
const LEVEL = {
  red: "red", high: "red", amber: "amber", yellow: "amber", orange: "amber",
  medium: "amber", moderate: "amber", green: "green", low: "green",
};
const BASIS_MARKERS = [
  ["per100", /\b(?:per|in|every|each|for)\s*100\s*(?:g|ml|grams?|millilit(?:re|er)s?)\b|\/\s*100\s*(?:g|ml)\b/gi],
  ["pack", new RegExp(`\\b(?:${PACK_WORDS})s?\\b`, "gi")],
  ["serving", /\b(?:servings?|portions?)\b/gi],
];

const PRICE_AMOUNT = "\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?";
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseNumber = (text) => {
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(text)) {
    const clean = text.replace(/,/g, "");
    return { value: Number(clean), decimals: (clean.split(".")[1] ?? "").length };
  }
  const clean = text.replace(",", ".");
  return { value: Number(clean), decimals: (clean.split(".")[1] ?? "").length };
};
const sameMoney = (claim, truth) => truth != null && claim.alts.some((a) => Math.round(a.value * 100) === Math.round(truth * 100));
const close = (claimed, decimals, truth) =>
  truth != null &&
  Math.abs(claimed - truth) <= Math.max(0.5 * 10 ** -decimals, 0.02 * Math.abs(truth)) + 1e-9;

// The words of each language. Regular expressions that are used with test(),
// exec() or search() have no "g" flag, so that they keep no state.
const EN = {
  prepare: (s) => s,
  currencies: { "£": "GBP", "€": "EUR", "$": "USD", "US$": "USD", GBP: "GBP", EUR: "EUR", USD: "USD", VND: "VND", pound: "GBP", pounds: "GBP" },
  pence: /(?<![\p{L}\p{N}.,])(\d+)\s?(?:p|pence)(?![\p{L}\p{N}]|\.\p{L})/giu,
  nutrients: NUTRIENT_PATTERNS,
  number: NUMBER,
  parse: (text) => [parseNumber(text)],
  unitOf,
  colour: COLOUR,
  level: (word) => LEVEL[word.toLowerCase()],
  basisMarkers: BASIS_MARKERS,
  per100Before: /(?:per|in|every|each|for|\/)\s*$/i,
  thresholdBefore: /(?:above|over|below|under|more than|less than|up to|exceeds?|threshold|limit|cut-?off|than)\s*$/i,
  sizeAfter: new RegExp(`^\\s*-?\\s*(?:(${PACK_WORDS})|(servings?|portions?))\\b`, "i"),
  sizeBefore: new RegExp(`\\b(?:(${PACK_WORDS})|(servings?|portions?))\\s*(?:of|is|weighs|size is|size of|\\()?\\s*$`, "i"),
  ofNutrient: (afterText) => /^\s*(?:of|in)\s+/i.test(afterText),
  skipColour: (text, start, end) =>
    /^\s*(?:threshold|cut-?offs?|limits?|boundar|criteri|values?\b|reference|juice|flavou?r|fruits?|beans?|peppers?|tea\b)/i.test(text.slice(end, end + 60)),
  lead: /^(?:-|\s+(?:(?:light|label|rating|colou?r)\s+)?(?:in|for|on)\s+)/i,
  leadStop: /[.;:()\d]|\b(?:red|amber|yellow|orange|green|high|medium|moderate|low|but|while|whereas|which|that|with)\b/i,
  listStart: /^\s*(?:(?:the|its|their|both|all)\s+)?$/i,
  // Does a list of nutrients go on over the gap to the next (or previous) mention?
  listGoesOn: (gap) => /^\s*(?:,|and|or|&|,\s*and|,\s*or)\s*$/i.test(gap),
  listGoesBack: (gap) => /^\s*(?:,|and|or|&|,\s*and)\s*$/i.test(gap),
  colourBetween: /\b(red|amber|yellow|orange|green|high|medium|moderate|low)\b/i,
  keepTarget: () => true,
  negation: /\b(?:not|no|never|isn't|aren't|isnt|arent)\s+(?:\w+\s+)?$/i,
  negationWindow: 16,
  riNear: /reference intake|\bRI\b/i,
};

// Vietnamese. \b does not work next to letters with diacritics, so the
// patterns use Unicode letter classes ("u" flag) for word edges.
const L = "\\p{L}\\p{N}";
const words = (body, flags = "iu") => new RegExp(`(?<![${L}])(?:${body})(?![${L}])`, flags);
const VI_PACK = "gói|túi|hộp|chai|lon|hũ|lọ|bịch|pack|packet|bottle|can|jar|box|bag";
const VI_SERVING = "khẩu phần|phần ăn|suất ăn|servings?|portions?";
const VI_NUTRIENT_PATTERNS = [
  // Order matters: "chất bột đường" is carbohydrate, not sugars, and
  // "chất béo bão hòa" is saturates, not fat.
  ["carbohydrate", words("chất bột đường|bột đường|tinh bột|carbohydrates?|carbs?", "giu"), "other"],
  ["saturates", words("(?:chất |axit )?béo (?:bão hòa|bão hoà|no)|saturates|saturated fats?", "giu"), "label"],
  ["fat", words("(?:tổng )?chất béo|total fats?|fats?", "giu"), "label"],
  ["sugars", words("(?:tổng )?(?:lượng )?đường|total sugars|sugars?", "giu"), "label"],
  ["salt", words("(?:lượng )?muối|salt", "giu"), "label"],
  ["energy", words("năng lượng|nhiệt lượng|kilocalo|calo|calories|calorie|energy", "giu"), "energy"],
  ["protein", words("chất đạm|đạm|proteins?", "giu"), "other"],
  ["fibre", words("chất xơ|fib(?:re|er)s?", "giu"), "other"],
  ["sodium", words("natri|sodium", "giu"), "other"],
  ["cholesterol", words("cholesterol", "giu"), "other"],
  ["vitamins", words("vitamins?", "giu"), "other"],
  ["minerals", words("canxi|sắt|kali|magie|magiê|kẽm|calcium|iron|potassium|magnesium|zinc", "giu"), "other"],
];
const VI_NUMBER = new RegExp(
  `(?<![${L}.,])(\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?)\\s?` +
    "(%|phần trăm|percent|kcal|kilocalo|kilocalories|calo|calories|kj|kilojoules|mg|miligam|milligrams?|" +
    `gam|grams?|gr|g|ml|mililít|mililit|millilit(?:re|er)s?|lít|lit(?:re|er)s?|lit|l)(?![${L}])`,
  "giu"
);
const VI_UNIT = { "phần trăm": "%", kilocalo: "kcal", calo: "kcal", gam: "g", miligam: "mg", mililít: "ml", mililit: "ml", lít: "l" };

// A Vietnamese reply may use a comma for decimals and a dot for thousands
// ("17,5 g", "1.990 kcal"), although rule 9 asks for "17.5 g" and "1990 kcal".
// A number that can be read both ways gives both values; the claim holds when
// one of them matches a fact.
function parseNumberVi(text) {
  const out = [];
  const add = (digits) => {
    const value = Number(digits);
    if (Number.isFinite(value)) out.push({ value, decimals: (digits.split(".")[1] ?? "").length });
  };
  const seps = text.match(/[.,]/g) ?? [];
  if (!seps.length) add(text);
  else if (seps.length === 1) {
    const [a, b] = text.split(/[.,]/);
    add(`${a}.${b}`); // a decimal mark
    if (b.length === 3 && a !== "0") add(`${a}${b}`); // or a thousands separator
  } else {
    const at = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
    const head = text.slice(0, at);
    const mark = text[at];
    const headSeps = new Set(head.match(/[.,]/g));
    if (headSeps.size === 1 && !headSeps.has(mark)) add(`${head.replace(/[.,]/g, "")}.${text.slice(at + 1)}`); // "1.990,5"
    if (headSeps.size === 1 && headSeps.has(mark)) add(text.replace(/[.,]/g, "")); // "1.234.567"
  }
  return out.length ? out : [{ value: NaN, decimals: 0 }];
}

const VI_COLOUR = new RegExp(
  `(?<![${L}])(xanh lá cây|xanh lá|xanh lục|xanh|đỏ|vàng|hổ phách|mức trung bình|cao|thấp|red|amber|green)(?![${L}])`,
  "giu"
);
const viLevel = (word) => {
  const k = word.toLowerCase();
  if (k === "đỏ" || k === "cao" || k === "red") return "red";
  if (k === "vàng" || k === "hổ phách" || k === "mức trung bình" || k === "amber") return "amber";
  return "green"; // xanh, xanh lá, xanh lục, thấp, green
};
const VI_LEVEL_WORDS = /^(?:cao|thấp|mức trung bình)$/i; // high, low, medium: also everyday words
const VI_OWN_COLOUR = new RegExp(`^\\s*(?:(?:ở\\s+)?mức\\s+)?(?:xanh|đỏ|vàng|cao|thấp|trung bình)(?![${L}])`, "iu");

const VI = {
  prepare: (s) => s.normalize("NFC"),
  currencies: { "£": "GBP", "€": "EUR", "$": "USD", GBP: "GBP", EUR: "EUR", USD: "USD", "bảng Anh": "GBP", euro: "EUR", "đô la": "USD", "US$": "USD", VND: "VND", vnđ: "VND", "đồng": "VND", "₫": "VND", pound: "GBP", pounds: "GBP" },
  nutrients: VI_NUTRIENT_PATTERNS,
  number: VI_NUMBER,
  parse: parseNumberVi,
  unitOf: (u) => VI_UNIT[u.toLowerCase()] ?? unitOf(u),
  colour: VI_COLOUR,
  level: viLevel,
  basisMarkers: [
    [
      "per100",
      new RegExp(
        `(?<![${L}])(?:trên|mỗi|trong|cho|với|per|in|every|each|for)\\s*100\\s*(?:g|ml|gam|grams?|mililít|mililit)(?![${L}])|\\/\\s*100\\s*(?:g|ml)(?![${L}])`,
        "giu"
      ),
    ],
    ["pack", words(VI_PACK, "giu")],
    ["serving", words(VI_SERVING, "giu")],
  ],
  per100Before: new RegExp(`(?:(?<![${L}])(?:trên|mỗi|trong|cho|với|per|in|every|each|for)|\\/)\\s*$`, "iu"),
  // "trên" (above), "dưới" (below), "hơn" (than), "quá" and "vượt quá" (over),
  // "ngưỡng đỏ là" (the red threshold is), "giới hạn" (limit), "tối đa" (at most).
  thresholdBefore: new RegExp(
    `(?<![${L}])(?:above|over|below|under|than|trên|dưới|hơn|quá|vượt|đến|tới|từ|tối đa|tối thiểu|` +
      `(?:ngưỡng|giới hạn|mức)(?:\\s+(?:đỏ|vàng|xanh|cao|thấp|tối đa|tối thiểu))?(?:\\s+(?:là|của|bằng))?)\\s*$`,
    "iu"
  ),
  sizeAfter: new RegExp(`^\\s*-?\\s*(?:(${VI_PACK})|(${VI_SERVING}))(?![${L}])`, "iu"),
  sizeBefore: new RegExp(
    `(?<![${L}])(?:(${VI_PACK})|(${VI_SERVING}))\\s*(?:(?:loại|cỡ|nặng|là|dung tích|khối lượng|of|is|\\()\\s*)?$`,
    "iu"
  ),
  // "29 g đường" (29 g of sugars): the nutrient comes right after the amount.
  ofNutrient: (afterText, inSentence, end, text) =>
    /^\s*của\s+/iu.test(afterText) || inSentence.some((x) => x.start >= end && x.start - end <= 2 && /^\s*$/.test(text.slice(end, x.start))),
  skipColour: (text, start, end, word) => {
    const before = text.slice(Math.max(0, start - 16), start);
    // "trà xanh" (green tea), "đậu xanh" (mung beans), "ớt đỏ" (red chilli),
    // "ngưỡng đỏ" (the red threshold), "chiều cao" (height).
    if (new RegExp(`(?<![${L}])(?:trà|chè|đậu|đỗ|ớt|táo|rau|nho|cải|tiêu|chanh|hạt|vị|hương|ngưỡng|giới hạn|tiêu chí|chuẩn|chiều|độ)\\s+$`, "iu").test(before)) {
      return true;
    }
    if (/^(?:cao|thấp)$/i.test(word)) {
      // "từ thấp đến cao" (lowest first), "cao hơn" (higher), "thấp nhất" (lowest).
      if (new RegExp(`(?<![${L}])(?:từ|đến|tới|sang)\\s+$`, "iu").test(before)) return true;
      if (new RegExp(`^\\s+(?:hơn|nhất|dần|đến|tới|cấp|su|điểm)(?![${L}])`, "iu").test(text.slice(end, end + 10))) return true;
    }
    return /^\s*(?:threshold|cut-?offs?|limits?)/i.test(text.slice(end, end + 20));
  },
  lead: new RegExp(`^\\s+(?:(?:đèn|nhãn|mức|màu)\\s+)?(?:cho|về|ở|với|đối với)\\s+`, "iu"),
  leadStop: new RegExp(`[.;:()\\d]|(?<![${L}])(?:đỏ|vàng|xanh|cao|thấp|nhưng|trong khi|còn|mà|vì|với|có|red|amber|green)(?![${L}])`, "iu"),
  listStart: /^\s*(?:(?:cả|các|lượng|hàm lượng)\s+)?$/iu,
  // A comma alone joins label nutrients only: in "đèn xanh cho đường, năng lượng
  // từ thấp đến cao" energy starts a new clause. A nutrient with its own colour
  // word ("năng lượng thấp") is not part of the list either.
  listGoesOn: (gap, next, text) =>
    /^\s*(?:,|và|hoặc|hay|&|,\s*và|,\s*hoặc)\s*$/iu.test(gap) &&
    (next.kind === "label" || /[^\s,]/.test(gap)) &&
    !VI_OWN_COLOUR.test(text.slice(next.end, next.end + 16)),
  listGoesBack: (gap, prev) =>
    /^\s*(?:,|và|hoặc|hay|&|,\s*và)\s*$/iu.test(gap) && (prev.kind === "label" || /[^\s,]/.test(gap)),
  colourBetween: new RegExp(`(?<![${L}])(?:xanh|đỏ|vàng|hổ phách|trung bình|cao|thấp|red|amber|green)(?![${L}])`, "iu"),
  // "năng lượng thấp" (low energy) is everyday talk, not a label colour.
  keepTarget: (word, target) => !(VI_LEVEL_WORDS.test(word) && target.kind === "energy"),
  // "không đỏ", "không có đèn đỏ", "không phải màu đỏ", "chưa ở mức cao". Not the
  // English "no": "chất béo no" is saturated fat.
  negation: new RegExp(`(?<![${L}])(?:không|chẳng|chưa)(?:\\s+(?:phải|có|là|ở|bị|hề))*(?:\\s+(?:đèn|mức|màu))?\\s+$`, "iu"),
  negationWindow: 24,
  riNear: /reference intake|\bRI\b|tham chiếu|khuyến nghị/iu,
};

const lexiconFor = (lang) => (lang === "vi" ? VI : EN);

const priceRegexes = new Map();
function priceRegexOf(lx) {
  if (!priceRegexes.has(lx)) {
    const tokens = Object.keys(lx.currencies).sort((a, b) => b.length - a.length).map(escapeRe).join("|");
    const token = `(?<!\\p{L})(${tokens})(?!\\p{L})`;
    const before = `${token}\\s?(${PRICE_AMOUNT})(?![${L}\\p{N}])`;
    const after = `(?<![${L}.,])(${PRICE_AMOUNT})(?![\\p{N}])\\s?(${tokens})(?!\\p{L})`;
    priceRegexes.set(lx, new RegExp(`${before}|${after}`, "giu"));
  }
  return priceRegexes.get(lx);
}

function takePrices(text, lx) {
  const claims = [];
  let masked = text;
  const lookup = Object.fromEntries(Object.entries(lx.currencies).map(([k, v]) => [k.toLowerCase(), v]));
  for (const m of text.matchAll(priceRegexOf(lx))) {
    const token = m[1] ?? m[4];
    const amount = m[2] ?? m[3];
    const alts = lx.parse(amount);
    claims.push({
      kind: "price",
      text: m[0],
      value: alts[0].value,
      decimals: alts[0].decimals,
      alts,
      unit: "price",
      currency: lookup[token.toLowerCase()],
      key: "price",
      keyKind: "price",
      start: m.index,
    });
    masked = masked.slice(0, m.index) + " ".repeat(m[0].length) + masked.slice(m.index + m[0].length);
  }
  if (lx.pence) {
    const scan = masked;
    for (const m of scan.matchAll(lx.pence)) {
      const value = Number(m[1]) / 100;
      claims.push({
        kind: "price",
        text: m[0],
        value,
        decimals: 2,
        alts: [{ value, decimals: 2 }],
        unit: "price",
        currency: "GBP",
        key: "price",
        keyKind: "price",
        start: m.index,
      });
      masked = masked.slice(0, m.index) + " ".repeat(m[0].length) + masked.slice(m.index + m[0].length);
    }
  }
  return { text: masked, claims };
}

// The claim's number holds for truth. scale turns litres into millilitres.
const near = (claim, truth, scale = 1) => claim.alts.some((a) => close(a.value * scale, a.decimals, truth));

function sentencesOf(text) {
  // Split at ". ", "! ", "? " and new lines. Decimal points have no space after
  // them. A full stop after a short form such as "sat." or "approx." does not split.
  const out = [];
  let start = 0;
  const cut = /(?<=[.!?])\s+|\n+/g;
  let m;
  while ((m = cut.exec(text))) {
    if (m[0][0] !== "\n" && /\b(?:sat|approx|e\.g|i\.e|vs|incl|ca|no)\.$/i.test(text.slice(Math.max(0, m.index - 8), m.index))) continue;
    if (m.index > start) out.push({ start, end: m.index });
    start = m.index + m[0].length;
  }
  if (start < text.length) out.push({ start, end: text.length });
  return out;
}

function mentionsIn(text, patterns = NUTRIENT_PATTERNS) {
  const found = [];
  for (const [key, pattern, kind] of patterns) {
    for (const m of text.matchAll(pattern)) {
      const s = m.index;
      const e = s + m[0].length;
      if (found.some((f) => s < f.end && e > f.start)) continue; // already part of a longer name
      found.push({ key, kind, start: s, end: e });
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

function nearest(items, pos, { maxDistance = 80, before = true, after = true } = {}) {
  let best = null;
  let bestD = Infinity;
  for (const it of items) {
    let d = Infinity;
    if (before && it.end <= pos) d = pos - it.end;
    else if (after && it.start >= pos) d = it.start - pos;
    if (d < bestD && d <= maxDistance) {
      bestD = d;
      best = it;
    }
  }
  return best;
}

// The start of the innermost bracket that holds pos, or -1 outside brackets.
function bracketAt(text, sentence, pos) {
  const open = [];
  for (let i = sentence.start; i < pos; i++) {
    if (text[i] === "(") open.push(i);
    else if (text[i] === ")") open.pop();
  }
  return open.length ? open[open.length - 1] : -1;
}

function basisAt(text, sentence, start, end, basisMarkers = BASIS_MARKERS) {
  const markers = [];
  const part = text.slice(sentence.start, sentence.end);
  const level = bracketAt(text, sentence, start);
  for (const [basis, re] of basisMarkers) {
    for (const m of part.matchAll(re)) {
      const s = sentence.start + m.index;
      const e = s + m[0].length;
      if (s <= start && e >= end) continue; // the marker is the number itself ("100 g")
      if (bracketAt(text, sentence, s) !== level) continue; // a marker in other brackets is about another number
      markers.push({ basis, start: s, end: e });
    }
  }
  const m = nearest(markers, start, { maxDistance: 120 });
  if (!m) return "any";
  // A marker after the number, before the next comma, wins over a closer marker before it.
  const tail = text.slice(end, sentence.end);
  const comma = tail.search(/[,;(]/);
  const limit = end + (comma < 0 ? tail.length : comma);
  const afterMarker = markers.filter((x) => x.start >= end && x.start <= limit).sort((a, b) => a.start - b.start)[0];
  return (afterMarker ?? m).basis;
}

function maskNames(text, facts, extraNames = [], prepare = (s) => s) {
  let out = text;
  const names = [facts.name, facts.brand, ...extraNames]
    .filter((n) => typeof n === "string" && n.trim().length > 1)
    .map(prepare)
    .sort((a, b) => b.length - a.length); // longer names first
  for (const name of names) {
    if (typeof name === "string" && name.trim().length > 1) {
      out = out.split(name).join(" ".repeat(name.length));
    }
  }
  return out;
}

// thresholdCue: the number follows a word such as "above" or "limit", so it
// can be a threshold of the rule base and not an amount in the product.
const candidateValues = (facts, kind, key, basis, unit, thresholdCue = false) => {
  const bases = basis === "any" ? ["per100", "pack", "serving"] : [basis];
  const values = [];
  if (kind === "nutrient") {
    for (const b of bases) {
      if (b === "per100") values.push(facts.per100[key]);
      else values.push(facts.amounts[b]?.[key]);
    }
    const t = facts.lights[key]?.thresholds;
    if (t && thresholdCue) values.push(t.low, t.high, t.highPortion);
  } else if (kind === "energy") {
    for (const b of bases) values.push(facts.energy[b]?.[unit]);
  } else if (kind === "ri") {
    for (const b of bases) values.push(facts.ri[b]?.[key]);
  } else if (kind === "size") {
    values.push(facts.pack?.value, facts.serving?.value);
    if (basis === "per100") values.push(100);
  }
  return values.filter((v) => v != null);
};

export function checkReply(reply, facts, { extraNames = [], lang = "en" } = {}) {
  const lx = lexiconFor(lang);
  const named = maskNames(lx.prepare(String(reply ?? "")), facts, extraNames, lx.prepare);
  const { text, claims: priceClaims } = takePrices(named, lx);
  const sentences = sentencesOf(text);
  const mentions = mentionsIn(text, lx.nutrients);
  const claims = [...priceClaims];
  const sentenceOf = (pos) => sentences.find((s) => pos >= s.start && pos <= s.end) ?? { start: 0, end: text.length };

  // Numbers with units.
  for (const m of text.matchAll(lx.number)) {
    const start = m.index;
    const end = start + m[0].length;
    const alts = lx.parse(m[1]);
    const { value, decimals } = alts[0];
    const unit = lx.unitOf(m[2]);
    const before = text.slice(Math.max(0, start - 8), start);
    if (alts.some((a) => a.value === 100) && (unit === "g" || unit === "ml") && lx.per100Before.test(before)) continue;
    const sentence = sentenceOf(start);
    const inSentence = mentions.filter((x) => x.start >= sentence.start && x.end <= sentence.end);
    const claim = { text: m[0], value, decimals, alts, unit, start };
    claim.thresholdCue = lx.thresholdBefore.test(text.slice(Math.max(0, start - 16), start));
    const afterText = text.slice(end, end + 20);
    const beforeText = text.slice(Math.max(sentence.start, start - 24), start);
    const sizeAfter = lx.sizeAfter.exec(afterText);
    const sizeBefore = lx.sizeBefore.exec(beforeText);
    const ofNutrient = lx.ofNutrient(afterText, inSentence, end, text);
    if (unit === "%") {
      claim.kind = "ri";
      const n = nearest(inSentence, start, { after: false }) ?? nearest(inSentence, start);
      claim.key = n?.key ?? null;
      claim.keyKind = n?.kind ?? null;
    } else if (unit === "kcal" || unit === "kj") {
      claim.kind = "energy";
      claim.key = "energy";
      claim.keyKind = "energy";
    } else if ((sizeAfter || sizeBefore) && !ofNutrient) {
      claim.kind = "size";
      claim.key = "size";
    } else {
      claim.kind = "nutrient";
      const direct = ofNutrient
        ? inSentence.find((x) => x.start >= end && x.start <= end + 12)
        : null;
      const n = direct ?? nearest(inSentence, start);
      claim.key = n?.key ?? null;
      claim.keyKind = n?.kind ?? null;
      if (unit === "mg") {
        claim.alts = alts.map((a) => ({ value: a.value / 1000, decimals: a.decimals + 3 }));
        claim.value = claim.alts[0].value;
        claim.decimals = claim.alts[0].decimals;
      }
    }
    claim.basis = claim.kind === "size" ? "any" : basisAt(text, sentence, start, end, lx.basisMarkers);
    claims.push(claim);
  }

  // Colour claims about label nutrients.
  for (const m of text.matchAll(lx.colour)) {
    const word = m[1];
    const start = m.index;
    const end = start + m[0].length;
    const after = text.slice(end, end + 60);
    if (lx.skipColour(text, start, end, word)) continue;
    const sentence = sentenceOf(start);
    const inSentence = mentions.filter((x) => x.start >= sentence.start && x.end <= sentence.end);
    let targets = [];
    // "high in fat and sugars", "red for salt", "a green light for salt", "low-fat".
    const lead = lx.lead.exec(after);
    if (lead) {
      let span = after.slice(lead[0].length, lead[0].length + 40);
      const stop = span.search(lx.leadStop);
      if (stop >= 0) span = span.slice(0, stop);
      const listStart = end + lead[0].length;
      const listEnd = listStart + span.length;
      const inSpan = inSentence.filter((x) => x.start >= listStart && x.end <= listEnd);
      // Only the list right after the word: "red for fat, saturates and sugars".
      // It ends at the first gap that is not a list separator, so in "a green
      // light for sugars on the list, lowest energy first" energy is not a target.
      if (inSpan.length && lx.listStart.test(text.slice(listStart, inSpan[0].start))) {
        targets = [inSpan[0]];
        for (let k = 1; k < inSpan.length; k++) {
          if (!lx.listGoesOn(text.slice(inSpan[k - 1].end, inSpan[k].start), inSpan[k], text)) break;
          targets.push(inSpan[k]);
        }
      }
    }
    if (!targets.length) {
      const prev = inSentence.filter((x) => x.end <= start);
      const n = nearest(prev, start, { after: false, maxDistance: 60 });
      if (n && lx.keepTarget(word, n)) {
        const between = text.slice(n.end, start);
        if (!lx.colourBetween.test(between)) {
          targets = [n];
          // Extend over a list: "fat, saturates and sugars are red".
          let k = prev.indexOf(n);
          while (k > 0 && lx.listGoesBack(text.slice(prev[k - 1].end, prev[k].start), prev[k - 1])) {
            targets.unshift(prev[k - 1]);
            k--;
          }
        }
      }
    }
    targets = targets.filter((t) => lx.keepTarget(word, t));
    if (!targets.length) continue; // a colour word that is not about a nutrient
    const negated = lx.negation.test(text.slice(Math.max(0, start - lx.negationWindow), start));
    for (const t of targets) {
      claims.push({ kind: "colour", text: m[0], colour: lx.level(word), negated, key: t.key, keyKind: t.kind, start });
    }
  }

  // Verify each claim.
  const problems = [];
  for (const c of claims) {
    if (c.kind === "price") {
      const ok = facts.price != null && facts.price.currency === c.currency && sameMoney(c, facts.price.amount);
      c.expected = facts.price ? [facts.price.amount] : [];
      c.verdict = ok ? "ok" : "problem";
      if (!ok) c.reason = `${c.text} matches no price that a tool returned for this product.`;
    } else if (c.kind === "colour") {
      if (c.keyKind !== "label") {
        c.verdict = "problem";
        c.reason = `The label has no colour for ${c.key}.`;
      } else {
        const truth = facts.lights[c.key]?.colour ?? null;
        const ok = truth != null && (c.negated ? truth !== c.colour : truth === c.colour);
        c.expected = truth;
        c.verdict = ok ? "ok" : "problem";
        if (!ok) c.reason = `${c.key} is ${truth ?? "without a colour"}, not ${c.negated ? "not " : ""}${c.colour}.`;
      }
    } else if (c.keyKind === "other") {
      c.verdict = "problem";
      c.reason = `The catalogue has no ${c.key} value (R4).`;
    } else if ((c.kind === "nutrient" || c.kind === "ri") && !c.key) {
      // Maybe it is a pack or serving size.
      const sizes = candidateValues(facts, "size", "size", "any");
      c.verdict = sizes.some((v) => near(c, v)) ? "ok" : "problem";
      if (c.verdict === "problem") c.reason = "A number that the checker cannot tie to a fact.";
    } else if (c.kind === "nutrient" && c.keyKind === "energy") {
      c.verdict = "problem";
      c.reason = "An energy value in grams.";
    } else if (c.kind === "nutrient" && (c.unit === "ml" || c.unit === "l")) {
      c.verdict = "problem";
      c.reason = `A ${c.key} amount in ${c.unit}: nutrient amounts are grams.`;
    } else {
      const unit = c.unit === "l" ? "ml" : c.unit;
      const scale = c.unit === "l" ? 1000 : 1;
      const values = candidateValues(facts, c.kind, c.key, c.basis, unit, c.thresholdCue);
      const ok = values.some((v) => near(c, v, scale));
      c.expected = values;
      c.verdict = ok ? "ok" : "problem";
      if (!ok) c.reason = `${c.text} for ${c.key} (${c.basis}) matches no fact.`;
    }
    if (c.verdict === "problem") problems.push(c);
  }
  return { ok: problems.length === 0, claims, problems, text };
}

// Facts with no product, for replies about the targets or the cart only.
const NO_PRODUCT = {
  name: null, brand: null, price: null, pack: null, serving: null, per100: {}, lights: {},
  amounts: { pack: {}, serving: {} }, ri: { per100: {}, pack: {}, serving: {} },
  energy: { per100: {}, pack: {}, serving: {} },
};

// The cart light as facts: values per 100 g of the cart and their colours.
export function cartAsFacts(cartLight) {
  const per100 = {};
  const lights = {};
  for (const [n, v] of Object.entries(cartLight?.nutrients ?? {})) {
    per100[n] = v.value;
    lights[n] = { colour: v.colour };
  }
  return { ...NO_PRODUCT, name: "the cart", per100, lights };
}

// numbers: [{ value, unit }] that code computed in this turn (targets, cart totals,
// shares of the daily maximum). unit: "kcal", "kj", "%" or "g".
// ruleNumbers: the thresholds (allowed after "above", "below" and similar words)
// and the reference intakes (allowed near the words "reference intake").
function allowedByNumbers(claim, text, numbers, ruleNumbers, lx = EN) {
  if (claim.kind === "colour") return false;
  if (claim.kind === "price") {
    return numbers.some((n) => n.unit === "price" && n.currency === claim.currency && sameMoney(claim, n.value));
  }
  const unit = claim.unit === "l" ? "ml" : claim.unit;
  const scale = claim.unit === "l" ? 1000 : 1;
  const same = (n) => near(claim, n.value, scale);
  if (unit === "kcal" || unit === "kj" || unit === "%") {
    return numbers.some((n) => n.unit === unit && same(n));
  }
  if (unit === "g" || unit === "mg") {
    if (numbers.some((n) => n.unit === "g" && same(n))) return true;
    if (claim.thresholdCue && ruleNumbers.thresholds.some((v) => near(claim, v, scale))) return true;
    const around = text.slice(Math.max(0, claim.start - 80), claim.start + 80);
    if (lx.riNear.test(around) && ruleNumbers.ri.some((v) => near(claim, v, scale))) return true;
  }
  return false;
}

// Where each product name occurs in the reply (case ignored). Brands are left
// out, because many products share a brand.
function nameSpans(reply, products, prepare = (s) => s) {
  const lower = reply.toLowerCase();
  const spans = [];
  products.forEach((f, idx) => {
    const name = typeof f.name === "string" ? prepare(f.name).trim().toLowerCase() : "";
    if (name.length < 4) return;
    for (let at = lower.indexOf(name); at >= 0; at = lower.indexOf(name, at + 1)) {
      spans.push({ idx, start: at, end: at + name.length });
    }
  });
  return spans;
}

// R3 for the store assistant. A claim passes when it holds for a product that
// the tools returned in this turn, or when it equals a number that code computed
// in this turn. When the sentence of a claim names products, the claim must hold
// for one of those products. Without any product or cart facts, colour words
// are general talk about the label and are not checked.
export function checkGrounded(reply, { products = [], cartLight = null, numbers = [], ruleBase = null, lang = "en" } = {}) {
  const lx = lexiconFor(lang);
  const raw = lx.prepare(String(reply ?? ""));
  const names = products.flatMap((f) => [f.name, f.brand]);
  const factsList = [...products];
  if (cartLight) factsList.push(cartAsFacts(cartLight));
  const general = factsList.length === 0;
  if (general) factsList.push(NO_PRODUCT);
  const runs = factsList.map((f) => checkReply(raw, f, { extraNames: names, lang }));
  const base = runs[0];
  const sentences = sentencesOf(base.text);
  const spans = nameSpans(raw, products, lx.prepare);
  const ruleNumbers = { thresholds: [], ri: [] };
  if (ruleBase) {
    for (const set of Object.values(ruleBase.thresholds)) {
      for (const t of Object.values(set)) ruleNumbers.thresholds.push(t.LOW, t.HIGH_100G, t.HIGH_PORTION);
    }
    ruleNumbers.thresholds.push(...Object.values(ruleBase.portionOver ?? {}));
    ruleNumbers.ri = Object.values(ruleBase.ri);
  }
  const problems = [];
  base.claims.forEach((claim, i) => {
    const sentence = sentences.find((s) => claim.start >= s.start && claim.start <= s.end) ?? { start: 0, end: raw.length };
    const named = new Set(spans.filter((s) => s.start < sentence.end && s.end > sentence.start).map((s) => s.idx));
    const pool = named.size ? runs.filter((_, k) => named.has(k)) : runs;
    if (pool.some((r) => r.claims[i]?.verdict === "ok")) return;
    if (general && claim.kind === "colour") return;
    if (allowedByNumbers(claim, base.text, numbers, ruleNumbers, lx)) return;
    const product = named.size ? [...named].map((k) => factsList[k].name).join(" or ") : null;
    problems.push({
      text: claim.text,
      kind: claim.kind,
      key: claim.key,
      reason: (named.size ? pool : runs).map((r) => r.claims[i]?.reason).find(Boolean) ?? claim.reason ?? "A claim that the checker cannot tie to a fact.",
      ...(product ? { product } : {}),
    });
  });
  return { ok: problems.length === 0, checked: base.claims.length, problems };
}
