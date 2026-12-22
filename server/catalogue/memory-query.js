import { loadRuleBase, matchesBands, BAND_COLOUR, NUTRIENTS } from "../assistant/rules.js";

const NO_GROUP_FILTER = ["All", "Category"];

const fold = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

let ruleBase = null;
const rules = () => (ruleBase ??= loadRuleBase());

function cleanBands(bands) {
  const given = bands && typeof bands === "object" ? bands : {};
  return Object.fromEntries(
    NUTRIENTS.filter((nutrient) => typeof given[nutrient] === "string" && Object.hasOwn(BAND_COLOUR, given[nutrient])).map((nutrient) => [
      nutrient,
      given[nutrient],
    ])
  );
}

function groupFilter(group, literal) {
  if (typeof group !== "string" || group === "") return null;
  if (!literal && NO_GROUP_FILTER.includes(group)) return null;
  const wanted = fold(group);
  return (product) => fold(product.group) === wanted;
}

export function createMemoryQuery(products) {
  const ordered = [...products].sort((a, b) => a.id - b.id);
  const byKey = new Map(ordered.map((product) => [product.id, product]));
  const toId = (value) => {
    const id = typeof value === "number" ? value : /^\s*\d+\s*$/.test(String(value)) ? parseInt(value, 10) : NaN;
    return Number.isInteger(id) ? id : null;
  };

  return {
    all: () => [...ordered],

    byId(value) {
      const id = toId(value);
      return id === null ? null : byKey.get(id) ?? null;
    },

    byIds(values) {
      const found = new Map();
      for (const value of values ?? []) {
        const product = this.byId(value);
        if (product) found.set(product.id, product);
      }
      return found;
    },

    groups() {
      const names = new Set(ordered.filter((product) => product.group).map((product) => product.group));
      return [...names].sort((a, b) => a.localeCompare(b, "en"));
    },

    list({ group, bands, page, limit, literalGroup = false } = {}) {
      const inGroup = groupFilter(group, literalGroup);
      const wanted = cleanBands(bands);
      let items = ordered.filter((product) => product.group && (!inGroup || inGroup(product)));
      if (Object.keys(wanted).length > 0) {
        const base = rules();
        items = items.filter((product) => matchesBands(base, product, wanted));
      }
      const total = items.length;
      const size = parseInt(limit, 10);
      if (size) {
        const pageNumber = Math.max(1, parseInt(page, 10) || 1);
        const offset = (pageNumber - 1) * size;
        items = items.slice(offset, offset + size);
      }
      return { items, total };
    },
  };
}
