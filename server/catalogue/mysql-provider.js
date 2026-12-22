import { dbPool } from "../dbconfig.js";
import { loadRuleBase, matchesBands, BAND_COLOUR, NUTRIENTS } from "../assistant/rules.js";
import { fromDbRow } from "./db-rows.js";

const TTL_MS = 10 * 60 * 1000;

const COLUMNS = `p.product_id, p.product_name, p.brand, p.origin, p.img, p.img_small, p.ingredients,
  n.pack_size, n.serving_size, n.energy, n.calories, n.fat, n.saturates, n.sugars, n.salt,
  c.level_0`;

const FROM_ALL = `FROM product p
  JOIN nutrient n ON n.product_id = p.product_id
  LEFT JOIN category c ON c.product_id = p.product_id`;

const FROM_LIST = `FROM product p
  JOIN nutrient n ON p.product_id = n.product_id
  JOIN category c ON p.product_id = c.product_id
  WHERE 1=1`;

export function createMysqlProvider({ name, entry }) {
  const profile = entry?.profile ?? {};
  let ruleBase = null;
  let cache = null;
  let pending = null;

  const rules = () => (ruleBase ??= loadRuleBase());

  async function all() {
    if (cache && Date.now() - cache.loadedAt < TTL_MS) return cache.products;
    if (!pending) {
      pending = (async () => {
        try {
          const [rows] = await dbPool.query(`SELECT ${COLUMNS} ${FROM_ALL} ORDER BY p.product_id`);
          const products = rows.map(fromDbRow);
          cache = { loadedAt: Date.now(), products };
          return products;
        } finally {
          pending = null;
        }
      })();
    }
    return pending;
  }

  async function byIds(ids) {
    const unique = [...new Set([...(ids ?? [])].map(Number).filter(Number.isFinite))];
    if (!unique.length) return new Map();
    const [rows] = await dbPool.query(`SELECT ${COLUMNS} ${FROM_ALL} WHERE p.product_id IN (?)`, [unique]);
    return new Map(rows.map((r) => [r.product_id, fromDbRow(r)]));
  }

  async function byId(id) {
    const n = Number(id);
    if (!Number.isFinite(n)) return null;
    return (await byIds([n])).get(n) ?? null;
  }

  async function groups() {
    const [rows] = await dbPool.query(`SELECT DISTINCT level_0 FROM category`);
    return rows.map((r) => r.level_0);
  }

  async function listByGroup(level0) {
    const [rows] = await dbPool.query(
      `SELECT ${COLUMNS} ${FROM_LIST} AND c.level_0 = ? ORDER BY p.product_id`,
      [level0]
    );
    const items = rows.map(fromDbRow);
    return { items, total: items.length };
  }

  async function list(params = {}) {
    const { level0, fat, saturates, sugars, salt, category, currentPage, limit } = params;
    if (level0 !== undefined) return listByGroup(level0);

    const limitNum = parseInt(limit, 10);
    const pageNum = Math.max(1, parseInt(currentPage, 10) || 1);
    const offset = (pageNum - 1) * limitNum;

    const given = { fat, saturates, sugars, salt };
    const bands = Object.fromEntries(
      NUTRIENTS.filter((n) => typeof given[n] === "string" && Object.hasOwn(BAND_COLOUR, given[n])).map((n) => [n, given[n]])
    );

    let where = "";
    const args = [];
    if (category && category !== "All" && category !== "Category") {
      where += ` AND c.level_0 = ?`;
      args.push(category);
    }

    if (Object.keys(bands).length > 0) {
      const [rows] = await dbPool.query(`SELECT ${COLUMNS} ${FROM_LIST}${where} ORDER BY p.product_id`, args);
      const rb = rules();
      const kept = rows.map(fromDbRow).filter((p) => matchesBands(rb, p, bands));
      return { items: limitNum ? kept.slice(offset, offset + limitNum) : kept, total: kept.length };
    }

    const [totalResult] = await dbPool.query(`SELECT COUNT(DISTINCT p.product_id) AS total ${FROM_LIST}${where}`, args);
    let sql = `SELECT ${COLUMNS} ${FROM_LIST}${where} ORDER BY p.product_id`;
    const mainArgs = [...args];
    if (limitNum) {
      sql += ` LIMIT ? OFFSET ?`;
      mainArgs.push(limitNum, offset);
    }
    const [rows] = await dbPool.query(sql, mainArgs);
    return { items: rows.map(fromDbRow), total: totalResult[0].total };
  }

  function invalidate() {
    cache = null;
  }

  async function info() {
    const [rows] = await dbPool.query(
      `SELECT COUNT(*) AS total FROM product p JOIN nutrient n ON n.product_id = p.product_id`
    );
    return {
      source: name,
      label: profile.label ?? name,
      provider: "mysql",
      currency: profile.currency ?? null,
      nameLanguage: profile.nameLanguage ?? null,
      searchHint: profile.searchHint ?? "",
      hasPrices: false,
      readOnly: false,
      productCount: rows[0].total,
    };
  }

  return { all, byId, byIds, groups, list, invalidate, info };
}
