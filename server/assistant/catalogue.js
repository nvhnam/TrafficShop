// The catalogue for the assistant, one record per product. It is loaded once
// per server instance and cached, because the colours are computed in code (R1)
// and a query over the label rules needs every product of a group (R5).
import { getRepository, onCatalogueInvalidate } from "../catalogue/index.js";

const TTL_MS = 10 * 60 * 1000;

const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
// Some names in the data have extra spaces ("Vanille  (Sojasun)"). One space
// keeps them readable and lets the reply checker find them in a sentence.
const text = (v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() || null : v ?? null);

export function toProduct(row) {
  return {
    id: row.product_id,
    name: text(row.product_name),
    brand: text(row.brand),
    origin: text(row.origin),
    img: row.img ?? null,
    price: row.price ?? null,
    group: row.level_0 ?? null,
    packSizeText: row.pack_size ?? null,
    servingSizeText: row.serving_size ?? null,
    per100: {
      energyKj: num(row.energy),
      energyKcal: num(row.calories),
      fat: num(row.fat),
      saturates: num(row.saturates),
      sugars: num(row.sugars),
      salt: num(row.salt),
    },
  };
}

async function loadFromRepository() {
  const repository = await getRepository();
  const [products, info] = await Promise.all([repository.all(), repository.info()]);
  return { products, info };
}

const ALWAYS_MISSING = ["protein", "fibre", "carbohydrate", "sodium"];

export const notInCatalogueFor = (products) =>
  products.some((p) => p.price) ? [...ALWAYS_MISSING] : [...ALWAYS_MISSING, "price"];

let loader = loadFromRepository;
let cache = null;
let pending = null;

onCatalogueInvalidate(() => {
  cache = null;
  pending = null;
});

// Tests load the catalogue from the SQL dump instead of the database.
export function setCatalogueLoader(fn) {
  loader = fn;
  cache = null;
  pending = null;
}

// level_0 has a few slug spellings of the same group, for example "sugary-snacks"
// (35 products) beside "Sugary snacks" (403). The assistant merges them under
// the most common spelling.
export function buildCatalogue(products, info = null) {
  const spellings = new Map(); // group key -> Map(spelling -> products)
  for (const p of products) {
    if (!p.group) continue;
    const k = groupKey(p.group);
    const m = spellings.get(k) ?? new Map();
    m.set(p.group, (m.get(p.group) ?? 0) + 1);
    spellings.set(k, m);
  }
  const display = new Map([...spellings].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
  const merged = products.map((p) => {
    const name = p.group ? display.get(groupKey(p.group)) : null;
    return name && name !== p.group ? { ...p, group: name } : p;
  });
  return {
    loadedAt: Date.now(),
    info,
    notInCatalogue: notInCatalogueFor(merged),
    products: merged,
    byId: new Map(merged.map((p) => [p.id, p])),
    groups: [...new Set(display.values())].sort(),
  };
}

export async function getCatalogue() {
  if (cache && Date.now() - cache.loadedAt < TTL_MS) return cache;
  if (!pending) {
    pending = (async () => {
      try {
        const loaded = await loader();
        cache = Array.isArray(loaded) ? buildCatalogue(loaded) : buildCatalogue(loaded.products, loaded.info ?? null);
        return cache;
      } finally {
        pending = null;
      }
    })();
  }
  return pending;
}

// Lower case without accents, for name search ("Crème" matches "creme").
export const fold = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// The assistant treats "-", "_" and spaces alike.
export const groupKey = (s) => fold(s).replace(/[-_\s]+/g, " ").trim();

export const sameGroup = (a, b) => typeof a === "string" && typeof b === "string" && groupKey(a) === groupKey(b);
