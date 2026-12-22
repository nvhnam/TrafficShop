import { parseCsv } from "../lib/csv.js";
import { parsePythonPairs } from "../lib/pyliteral.js";
import { normaliseSize, parseSize, formatSize } from "../lib/sizes.js";

const toNumber = (text) => parseFloat(String(text).replace(",", "."));
const round1 = (value) => Math.round(value * 10) / 10;
const increment = (counts, key) => {
  counts[key] = (counts[key] ?? 0) + 1;
};

function compileRules(config) {
  const flags = "i";
  const keyRules = Object.fromEntries(
    Object.entries(config.nutrientKeys).map(([nutrient, rule]) => [
      nutrient,
      { include: new RegExp(rule.include, flags), exclude: rule.exclude ? new RegExp(rule.exclude, flags) : null },
    ])
  );
  return {
    config,
    keyRules,
    prepared: config.preparedPatterns.map((pattern) => new RegExp(pattern, flags)),
    servingPatterns: config.servingPatterns.map((pattern) => new RegExp(pattern, flags)),
    energy: {
      kj: new RegExp(config.energy.kj, flags),
      kcal: new RegExp(config.energy.kcal, flags),
      pair: new RegExp(config.energy.pair),
      bare: new RegExp(config.energy.bare),
    },
    nutrientValue: new RegExp(config.nutrientValue, flags),
  };
}

function normaliseKey(key) {
  let current = String(key).toLowerCase();
  for (;;) {
    const next = current
      .replace(/^[\s\-*():•]+/, "")
      .replace(/^of\s+which\s*:?/, "")
      .trim();
    if (next === current) break;
    current = next;
  }
  return current.replace(/[\s:*)]+$/, "");
}

function readPairs(text) {
  try {
    return parsePythonPairs(text);
  } catch {
    return [];
  }
}

function readEnergy(pairs, rules) {
  const found = { kj: null, kcal: null };
  const { energy } = rules;
  const { kjKey, kcalKey } = rules.config.energy;
  for (const [key, value] of pairs) {
    const kj = value.match(energy.kj);
    const kcal = value.match(energy.kcal);
    if (kj || kcal) {
      if (kj && found.kj === null) found.kj = toNumber(kj[1]);
      if (kcal && found.kcal === null) found.kcal = toNumber(kcal[1]);
      continue;
    }
    const label = normaliseKey(key);
    const hasKj = label.includes(kjKey);
    const hasKcal = label.includes(kcalKey);
    const pair = value.match(energy.pair);
    if (pair && hasKj && hasKcal) {
      if (found.kj === null) found.kj = toNumber(pair[1]);
      if (found.kcal === null) found.kcal = toNumber(pair[2]);
      continue;
    }
    const bare = value.match(energy.bare);
    if (!bare) continue;
    if (hasKcal && !hasKj && found.kcal === null) found.kcal = toNumber(bare[1]);
    else if (hasKj && !hasKcal && found.kj === null) found.kj = toNumber(bare[1]);
  }
  return found;
}

function readNutrient(pairs, rules, nutrient) {
  const rule = rules.keyRules[nutrient];
  for (const [key, value] of pairs) {
    if (rules.energy.kj.test(value) || rules.energy.kcal.test(value)) continue;
    const label = normaliseKey(key);
    if (!rule.include.test(label) || (rule.exclude && rule.exclude.test(label))) continue;
    const match = value.match(rules.nutrientValue);
    if (!match) continue;
    const unit = (match[2] ?? "g").toLowerCase();
    const factor = rules.config.massUnitsInGrams[unit];
    if (factor === undefined) continue;
    return +(toNumber(match[1]) * factor).toFixed(4);
  }
  return null;
}

function isPreparedBasis(pairs, rules) {
  return pairs.some(([key, value]) => rules.prepared.some((pattern) => pattern.test(key) || pattern.test(value)));
}

function dividedSize(packText, count) {
  const pack = parseSize(packText);
  if (!pack || !(count > 0)) return null;
  const small = pack.unit === "kg" ? { value: pack.value * 1000, unit: "g" } : pack.unit === "l" ? { value: pack.value * 1000, unit: "ml" } : pack;
  const portion = round1(small.value / count);
  return portion > 0 ? formatSize(portion, small.unit) : null;
}

function readServing(servingCell, pairs, packText, rules) {
  const divide = (text) => {
    for (const pattern of rules.servingPatterns) {
      const match = text.match(pattern);
      if (match) return dividedSize(packText, parseFloat(match[1]));
    }
    return undefined;
  };
  const cell = servingCell.trim();
  if (cell) {
    const divided = divide(cell);
    if (divided !== undefined) return divided;
    const explicit = normaliseSize(cell);
    if (explicit) return explicit;
  }
  for (const [key] of pairs) {
    const divided = divide(key.trim());
    if (divided !== undefined) return divided;
  }
  return null;
}

function readObservedAt(text, rules) {
  const match = String(text ?? "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!match) return null;
  const month = parseInt(match[1], 10);
  const day = parseInt(match[2], 10);
  const year = match[3].length === 2 ? rules.config.twoDigitYearBase + parseInt(match[3], 10) : parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function readPrice(row, rules) {
  const amount = parseFloat(row.price);
  const observedAt = readObservedAt(row.scraped_at, rules);
  if (!Number.isFinite(amount) || amount <= 0 || !observedAt) return null;
  return { amount, currency: row.currency.trim() || rules.config.defaultCurrency, observedAt };
}

function pickGroup(row, aisleKey, summary, config) {
  const sku = row.sku.trim();
  if (Object.hasOwn(config.skuGroups, sku)) return config.skuGroups[sku];
  if (Object.hasOwn(config.aisleGroups, aisleKey)) return config.aisleGroups[aisleKey];
  const department = aisleKey.split(config.breadcrumbSeparator)[0];
  if (Object.hasOwn(config.departmentGroups, department)) return config.departmentGroups[department];
  increment(summary.unmappedAisles, aisleKey);
  return config.defaultGroup;
}

const REQUIRED_COLUMNS = [
  "name", "sku", "price", "currency", "breadcrumbs", "images", "pack_size",
  "serving_size", "nutrition", "scraped_at", "brand", "ingredients", "product_origin",
];

function pickImage(row, sku, config) {
  if (Object.hasOwn(config.skuImages, sku)) return config.skuImages[sku];
  return (row.images.split(config.imageSeparator)[0] ?? "").trim();
}

export function parseTesco(csvText, config) {
  const rules = compileRules(config);
  const rows = parseCsv(csvText);
  if (rows.length) {
    const absent = REQUIRED_COLUMNS.filter((column) => !(column in rows[0]));
    if (absent.length) throw new Error(`tesco catalogue: missing column(s) ${absent.join(", ")}`);
  }
  const products = [];
  const rejected = [];
  const seenIds = new Set();
  const summary = { rows: rows.length, kept: 0, rejected: 0, byReason: {}, byGroup: {}, unmappedAisles: {} };

  const reject = (row, reason) => {
    rejected.push({ id: row.sku?.trim() || null, name: (row.name ?? "").trim(), reason });
    summary.rejected += 1;
    increment(summary.byReason, reason);
  };

  for (const row of rows) {
    const crumbs = row.breadcrumbs.split(config.breadcrumbSeparator).map((part) => part.trim()).filter(Boolean);
    const department = crumbs[0] ?? "";
    const aisleKey = crumbs.slice(0, 2).join(config.breadcrumbSeparator);

    if (!config.departments.includes(department)) {
      reject(row, "department");
      continue;
    }
    if (config.excludeAisles.includes(aisleKey)) {
      reject(row, "aisle");
      continue;
    }
    const id = /^\d+$/.test(row.sku.trim()) ? parseInt(row.sku.trim(), 10) : null;
    const name = row.name.replace(/\s+/g, " ").trim();
    if (id === null || !Number.isSafeInteger(id) || !name) {
      reject(row, "identity");
      continue;
    }
    if (seenIds.has(id)) {
      reject(row, "duplicate");
      continue;
    }

    const pairs = readPairs(row.nutrition);
    if (isPreparedBasis(pairs, rules)) {
      reject(row, "prepared-basis");
      continue;
    }

    const per100 = { energyKj: null, energyKcal: null };
    for (const nutrient of config.requiredNutrients) per100[nutrient] = readNutrient(pairs, rules, nutrient);
    const missing = config.requiredNutrients.find((nutrient) => per100[nutrient] === null);
    if (missing) {
      reject(row, `missing:${missing}`);
      continue;
    }
    const energy = readEnergy(pairs, rules);
    if (energy.kj === null && energy.kcal === null) {
      reject(row, "missing:energy");
      continue;
    }
    per100.energyKj = energy.kj ?? round1(energy.kcal * config.kjPerKcal);
    per100.energyKcal = energy.kcal ?? round1(energy.kj / config.kjPerKcal);

    const packSizeText = normaliseSize(row.pack_size);
    const group = pickGroup(row, aisleKey, summary, config);
    const img = pickImage(row, String(id), config);

    seenIds.add(id);
    increment(summary.byGroup, group);
    summary.kept += 1;
    products.push({
      id,
      name,
      brand: row.brand.trim(),
      origin: row.product_origin.trim() || null,
      img,
      imgSmall: img,
      ingredients: row.ingredients.trim(),
      group,
      packSizeText,
      servingSizeText: readServing(row.serving_size, pairs, packSizeText, rules),
      per100: {
        energyKj: per100.energyKj,
        energyKcal: per100.energyKcal,
        fat: per100.fat,
        saturates: per100.saturates,
        sugars: per100.sugars,
        salt: per100.salt,
      },
      price: readPrice(row, rules),
    });
  }

  return { products, rejected, summary };
}
