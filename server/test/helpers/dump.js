// The catalogue from the store's MySQL dump (datafood/openfood.sql), so that the
// tests run offline and never touch the database. Rows go through the assistant's own
// toProduct, so the tests also check the mapping of the database columns.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { toProduct, buildCatalogue } from "../../assistant/catalogue.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(here, "../../..");
export const DUMP_PATH = path.join(REPO_ROOT, "datafood", "openfood.sql");
const COLORS = path.join(REPO_ROOT, "client", "src", "Components", "Visualization", "Colors");
export const CLIENT_THRESHOLDS = path.join(COLORS, "thresholds.json");
export const STORE_GET_COLOR = path.join(COLORS, "getColor.js");

const ESCAPES = { n: "\n", r: "\r", t: "\t", 0: "\0", Z: "\x1a" };

const toValue = (text) => {
  const t = text.trim();
  if (t === "" || t === "NULL") return null;
  const n = Number(t);
  return Number.isNaN(n) ? t : n;
};

function parseInsertRows(sql, table) {
  const marker = "INSERT INTO `" + table + "` VALUES ";
  const rows = [];
  let from = 0;
  for (;;) {
    const start = sql.indexOf(marker, from);
    if (start < 0) break;
    let i = start + marker.length;
    let row = null;
    let field = "";
    let quoted = false;
    let inQuote = false;
    let depth = 0;
    const endField = () => {
      row.push(quoted ? field : toValue(field));
      field = "";
      quoted = false;
    };
    for (; i < sql.length; i++) {
      const c = sql[i];
      if (inQuote) {
        if (c === "\\") {
          i++;
          field += ESCAPES[sql[i]] ?? sql[i];
        } else if (c === "'") {
          if (sql[i + 1] === "'") {
            field += "'";
            i++;
          } else inQuote = false;
        } else field += c;
      } else if (c === "'") {
        inQuote = true;
        quoted = true;
      } else if (c === "(" && depth === 0) {
        depth = 1;
        row = [];
        field = "";
        quoted = false;
      } else if (c === "," && depth === 1) endField();
      else if (c === ")" && depth === 1) {
        endField();
        rows.push(row);
        depth = 0;
      } else if (c === ";" && depth === 0) break;
      else if (depth === 1) field += c;
    }
    from = i;
  }
  return rows;
}

function parseColumns(sql, table) {
  const m = sql.match(new RegExp("CREATE TABLE `" + table + "` \\(([\\s\\S]*?)\\) ENGINE"));
  if (!m) throw new Error(`No CREATE TABLE for ${table} in the dump`);
  return [...m[1].matchAll(/^\s*`(\w+)`/gm)].map((x) => x[1]);
}

function tableObjects(sql, table) {
  const cols = parseColumns(sql, table);
  return parseInsertRows(sql, table).map((r) => {
    if (r.length !== cols.length) throw new Error(`${table}: row has ${r.length} fields, expected ${cols.length}`);
    return Object.fromEntries(cols.map((c, k) => [c, r[k]]));
  });
}

let products = null;

// The rows of the assistant's catalogue query (catalogue.js), from the dump.
export function dumpProducts() {
  if (products) return products;
  const sql = fs.readFileSync(DUMP_PATH, "utf8");
  const nutrients = new Map(tableObjects(sql, "nutrient").map((n) => [n.product_id, n]));
  const groups = new Map(tableObjects(sql, "category").map((c) => [c.product_id, c.level_0]));
  products = tableObjects(sql, "product")
    .filter((p) => nutrients.has(p.product_id)) // the query joins nutrient
    .map((p) => toProduct({ ...p, ...nutrients.get(p.product_id), level_0: groups.get(p.product_id) ?? null }));
  return products;
}

export const dumpCatalogue = () => buildCatalogue(dumpProducts());
