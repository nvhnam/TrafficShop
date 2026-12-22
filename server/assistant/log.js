// Records of what the shop assistant did (R5: every action is logged with its
// inputs and its rule). One record per call of POST /api/assistant,
// /api/assistant/targets and /api/assistant/cart-summary.
//
// A record holds what an exact replay needs and nothing more:
// - the profile values that the daily targets used, and the targets with their policy;
// - every tool call with its input;
// - every product list that the assistant put on the shop page, with its query
//   and the ids of its products;
// - the reply check, the source of the reply (model or template) and the model;
// - the version of the label rules.
// It never holds the text of the shopper's messages or of the replies.
//
// Records go to the table assistant_log (schema in datafood/openfood.sql).
// The console gets one summary line per record, without the profile values.
// Until the table exists, the summary line is all that is kept; the server warns once.

const MAX_PRODUCT_IDS = 200;

const targetsRecord = (t) =>
  !t
    ? null
    : t.ok
      ? { ok: true, policy: t.policy, goal: t.goal, activity: t.activity, bmr: t.bmr, need: t.need, min: t.min, max: t.max }
      : { ok: false, policy: t.policy, missing: t.missing };

const listRecord = (a) => ({
  query: a.query,
  text: a.texts?.en ?? a.text,
  total: a.total,
  productIds: (a.productIds ?? []).slice(0, MAX_PRODUCT_IDS),
});

// One turn of POST /api/assistant. out: the result of answer(). log: its
// internal record (every step and every list, also the ones that a later list replaced).
export function turnRecord({ userId = null, page = {}, profile = null, out, log, rulesVersion = null }) {
  return {
    endpoint: "assistant",
    userId,
    pageType: page.type ?? null,
    productId: page.productId ?? null,
    lang: out.lang ?? "en",
    rulesVersion,
    entry: {
      profile,
      targets: targetsRecord(out.targets),
      tools: log?.steps ?? out.tools ?? [],
      lists: (log?.actions ?? []).filter((a) => a.type === "show_products").map(listRecord),
      shownOnPage: out.actions?.[0] ? listRecord({ ...out.actions[0], productIds: out.actions[0].products?.map((p) => p.product_id) }) : null,
      focusProductId: out.focus?.productId ?? null,
      source: out.source,
      model: out.model,
      modelFailures: out.modelFailures,
      check: {
        ok: out.check?.ok ?? null,
        drafts: out.check?.drafts ?? 0,
        problems: (out.check?.problems ?? []).map((p) => ({ kind: p.kind, key: p.key ?? null, text: p.text })),
      },
      ms: out.ms,
    },
  };
}

// POST /api/assistant/targets.
export function targetsRecordOf({ profile, targets, lang = "en", rulesVersion = null }) {
  return { endpoint: "targets", userId: null, pageType: null, productId: null, lang, rulesVersion, entry: { profile, targets: targetsRecord(targets) } };
}

// POST /api/assistant/cart-summary.
export function cartRecordOf({ userId, profile, targets, summary, lang = "en", rulesVersion = null }) {
  return {
    endpoint: "cart-summary",
    userId,
    pageType: "cart",
    productId: null,
    lang,
    rulesVersion,
    entry: {
      profile,
      targets: targetsRecord(targets),
      items: summary.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      energyOfPacksKcal: summary.energyOfPacksKcal,
      cartLight: Object.fromEntries(Object.entries(summary.cartLight?.nutrients ?? {}).map(([n, v]) => [n, v.colour])),
    },
  };
}

let tableMissing = false;

// Writes one record. Never throws: a failed write leaves the console line.
// db: an object with query(sql, params), by default the store's pool.
export function summaryLine(record) {
  const e = record.entry ?? {};
  return {
    event: "assistant_action",
    at: new Date().toISOString(),
    endpoint: record.endpoint,
    page: record.pageType,
    lang: record.lang,
    loggedIn: record.userId != null,
    targets: e.targets ? { ok: e.targets.ok, policy: e.targets.policy, min: e.targets.min ?? null, max: e.targets.max ?? null } : null,
    tools: (e.tools ?? []).map((t) => t.tool),
    lists: (e.lists ?? []).map((l) => l.total),
    source: e.source ?? null,
    model: e.model ?? null,
    checkOk: e.check?.ok ?? null,
    drafts: e.check?.drafts ?? null,
    problems: e.check?.problems?.length ?? null,
    ms: e.ms ?? null,
    rules: record.rulesVersion,
  };
}

export async function writeRecord(record, { db = null, console: out = console } = {}) {
  out.log(JSON.stringify(summaryLine(record)));
  if (tableMissing) return false;
  try {
    const pool = db ?? (await import("../dbconfig.js")).dbPool;
    await pool.query(
      "INSERT INTO assistant_log (endpoint, user_id, page_type, product_id, lang, rules_version, entry) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [record.endpoint, record.userId, record.pageType, record.productId, record.lang, record.rulesVersion, JSON.stringify(record.entry)]
    );
    return true;
  } catch (error) {
    if (error?.code === "ER_NO_SUCH_TABLE") {
      tableMissing = true;
      out.warn("[assistant] the table assistant_log does not exist; create it from datafood/openfood.sql. Records go to the console only.");
    } else {
      out.warn("[assistant] could not write the action record", error?.code ?? error?.message ?? error);
    }
    return false;
  }
}

// For tests.
export function resetLogState() {
  tableMissing = false;
}
