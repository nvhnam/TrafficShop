import fs from "node:fs/promises";
import path from "node:path";
import { getAdapter } from "./sources/index.js";
import { validateProduct } from "./canonical.js";
import { createMemoryQuery } from "./memory-query.js";

async function loadCatalogue({ name, entry, serverRoot }) {
  const adapter = getAdapter(entry.adapter);
  const [csvText, configText] = await Promise.all([
    fs.readFile(path.resolve(serverRoot, entry.data), "utf8"),
    fs.readFile(path.resolve(serverRoot, entry.adapterConfig), "utf8"),
  ]);
  const parsed = adapter.parse(csvText, JSON.parse(configText));
  const products = [];
  let invalid = 0;
  for (const product of parsed.products) {
    if (validateProduct(product).length === 0) products.push(product);
    else invalid += 1;
  }
  const unmapped = Object.keys(parsed.summary.unmappedAisles ?? {}).length;
  console.info(
    `catalogue ${name}: kept ${products.length}, rejected ${parsed.summary.rejected + invalid} (invalid ${invalid}), unmapped aisles ${unmapped}`
  );
  return { query: createMemoryQuery(products), products, summary: { ...parsed.summary, invalid } };
}

export function createFileProvider({ name, entry, serverRoot }) {
  let loading = null;
  const load = () => {
    if (!loading) {
      loading = loadCatalogue({ name, entry, serverRoot }).catch((error) => {
        loading = null;
        throw error;
      });
    }
    return loading;
  };
  const profile = entry.profile ?? {};

  return {
    async info() {
      const { products } = await load();
      return {
        source: name,
        label: profile.label ?? name,
        provider: "file",
        currency: profile.currency ?? null,
        nameLanguage: profile.nameLanguage ?? null,
        searchHint: profile.searchHint ?? "",
        hasPrices: products.some((product) => product.price),
        readOnly: true,
        productCount: products.length,
      };
    },
    async summary() {
      return (await load()).summary;
    },
    async all() {
      return (await load()).query.all();
    },
    async byId(id) {
      return (await load()).query.byId(id);
    },
    async byIds(ids) {
      return (await load()).query.byIds(ids);
    },
    async groups() {
      return (await load()).query.groups();
    },
    async list(params = {}) {
      const { query } = await load();
      const { level0, fat, saturates, sugars, salt, category, currentPage, limit } = params;
      if (level0 !== undefined) return query.list({ group: level0, literalGroup: true });
      return query.list({ group: category, bands: { fat, saturates, sugars, salt }, page: currentPage, limit });
    },
    invalidate() {
      loading = null;
    },
  };
}
