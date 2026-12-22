// The grounded shop assistant.
// POST /api/assistant: one chat turn. The model answers with four tools that
// run the store's own code (assistant/tools.js), each reply is checked against
// what the tools returned (assistant/checker.js), and a reply that fails the
// check twice is replaced by a reply built from the facts (assistant/template.js).
// POST /api/assistant/targets: the daily energy target from a profile (no model).
// POST /api/assistant/cart-summary: the logged-in shopper's cart rated with the
// same rules (no model).
// Each takes lang, "en" (default) or "vi": the language of the reply and of the
// texts that the shop shows (assistant/i18n.js).
import express from "express";
import { generateText, isStepCount } from "ai";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { loadRuleBase } from "../assistant/rules.js";
import { getCatalogue } from "../assistant/catalogue.js";
import { toListItem } from "../catalogue/db-rows.js";
import { productFacts } from "../assistant/facts.js";
import { dailyTargets } from "../assistant/targets.js";
import { loadCartItems, cartSummary } from "../assistant/cart.js";
import { makeTools, computedNumbers } from "../assistant/tools.js";
import { buildInstructions } from "../assistant/context.js";
import { checkGrounded } from "../assistant/checker.js";
import { fallbackReply, replyFromFacts, cartReply, targetsReply } from "../assistant/template.js";
import { runWithFallback, describeError } from "../assistant/models.js";
import { normalizeLang } from "../assistant/i18n.js";
import { turnRecord, targetsRecordOf, cartRecordOf, writeRecord } from "../assistant/log.js";

const assistant = express.Router();

const MAX_STEPS = 5; // model calls in one draft; the last one cannot call tools
const BUDGET_MS = 50_000; // the whole turn, inside the 60 s limit of vercel.json
const CALL_MS = 25_000; // one draft with one model
const MIN_CALL_MS = 4_000; // do not start a model call with less time than this
const MAX_MESSAGES = 20;
const MAX_CHARS = 2_000;
const ROLES = new Set(["user", "assistant"]);
const PAGE_TYPES = new Set(["list", "product", "cart", "other"]);
const PROFILE_FIELDS = ["age", "gender", "height", "weight", "goal", "activity"];

let RULE_BASE = null;
const ruleBase = () => (RULE_BASE ??= loadRuleBase());

// ---- Input -----------------------------------------------------------------

export function parseProfile(raw) {
  if (!raw || typeof raw !== "object") return null;
  const out = {};
  for (const k of PROFILE_FIELDS) {
    const v = raw[k];
    if (v === undefined || v === null || v === "") continue;
    out[k] = typeof v === "string" ? v.slice(0, 40) : v;
  }
  return Object.keys(out).length ? out : null;
}

export function parseInput(body = {}) {
  if (!Array.isArray(body?.messages)) return { error: "messages must be an array" };
  const messages = body.messages
    .filter((m) => m && ROLES.has(m.role) && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  while (messages.length && messages[0].role !== "user") messages.shift(); // Gemini starts with the user
  if (!messages.length || messages.at(-1).role !== "user") {
    return { error: "The last message must come from the shopper" };
  }
  const p = body.page && typeof body.page === "object" ? body.page : {};
  const type = PAGE_TYPES.has(p.type) ? p.type : "other";
  const page = { type };
  const productId = Number.parseInt(p.productId, 10);
  if (type === "product" && Number.isFinite(productId)) page.productId = productId;
  if (typeof p.category === "string" && p.category.trim()) page.category = p.category.trim().slice(0, 60);
  return { messages, page, profile: parseProfile(body.profile), lang: normalizeLang(body.lang) };
}

// ---- One turn --------------------------------------------------------------

const emptyCollected = (focus) => ({
  products: new Map(focus ? [[focus.id, focus]] : []),
  steps: [],
  actions: [],
  found: null,
  cart: null,
});

const copyCollected = (c) => ({
  products: new Map(c.products),
  steps: [...c.steps],
  actions: [...c.actions],
  found: c.found,
  cart: c.cart,
});

// A product as the shop list shows it (the shape of GET /product-with-nutrients).
export const listRow = (p) => toListItem(p);

function checkNote(problems, lang = "en") {
  const lines = problems.slice(0, 8).map((p) => `- "${p.text}"${p.key ? ` (${p.key})` : ""}${p.product ? ` about ${p.product}` : ""}: ${p.reason}`);
  return [
    "[Store check. This message is from the store, not from the shopper.]",
    "Your last reply states numbers or colours that do not match the store's data:",
    ...lines,
    "Write your reply to the shopper's last message again. Copy every number and colour exactly from PAGE, PROFILE or a tool result, or leave it out.",
    ...(lang === "vi" ? ["Write it in Vietnamese, with the words of rule 9."] : []),
  ].join("\n");
}

// The notes above a reply that the store wrote from its facts.
const NOTES = {
  en: {
    mismatch: "My answer did not match the store's data, so here are the facts from the store.",
    noModel: "The AI model is not available right now, so here are the store's facts for this page.",
    tryAgain: "Please try again in a minute. Meanwhile you can use the traffic-light filters of the shop.",
  },
  vi: {
    mismatch: "Câu trả lời của tôi không khớp với dữ liệu của cửa hàng, nên đây là thông tin từ cửa hàng.",
    noModel: "Mô hình AI hiện không khả dụng, nên đây là thông tin của cửa hàng cho trang này.",
    tryAgain: "Bạn vui lòng thử lại sau một phút. Trong lúc chờ, bạn có thể dùng bộ lọc đèn giao thông của cửa hàng.",
  },
};

async function callModel({ model, instructions, messages, tools, deadline, maxRetries }) {
  const left = deadline - Date.now();
  if (left < MIN_CALL_MS) {
    const error = new Error("No time left for a model call");
    error.name = "BudgetError";
    throw error;
  }
  const result = await generateText({
    model,
    instructions,
    messages,
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    // The last step must write the reply: no more tool calls.
    prepareStep: ({ stepNumber }) => (stepNumber >= MAX_STEPS - 1 ? { toolChoice: "none" } : undefined),
    maxRetries,
    timeout: { totalMs: Math.min(CALL_MS, left) },
    // Temperature stays at the model default, as Google advises for Gemini 3.
    providerOptions: { google: { thinkingConfig: { thinkingLevel: "low" } } },
  });
  if (!result.text?.trim()) {
    const error = new Error("The model returned no text");
    error.name = "EmptyReplyError";
    throw error;
  }
  return result;
}

// The reply when no model could answer: the facts of the page.
async function factsOfPage(turn, page) {
  const c = turn.collected;
  if (c.found || c.cart) return { focus: null, found: c.found, cart: c.cart, targets: null };
  const focus = page.type === "product" ? [...c.products.values()][0] ?? null : null;
  let cart = null;
  if (page.type === "cart" && turn.userId) {
    try {
      cart = cartSummary(turn.ruleBase, turn.catalogue, await turn.loadCart(turn.userId), turn.targets, turn.lang);
    } catch (error) {
      console.warn("[assistant] cart for the fallback reply failed", describeError(error));
    }
  }
  return { focus, found: null, cart, targets: turn.targets };
}

export async function answer({ messages, page = { type: "other" }, profile = null, userId = null, lang: rawLang = "en" }, deps = {}) {
  const started = Date.now();
  const deadline = started + (deps.budgetMs ?? BUDGET_MS);
  const lang = normalizeLang(rawLang);
  const rb = deps.ruleBase ?? ruleBase();
  const catalogue = await (deps.getCatalogue ?? getCatalogue)();
  const targets = profile ? dailyTargets(profile, deps.policyId, lang) : null;
  const product = page.type === "product" && page.productId != null ? catalogue.byId.get(page.productId) : null;
  const focus = product ? productFacts(rb, product, { notInCatalogue: catalogue.notInCatalogue }) : null;
  const turn = {
    ruleBase: rb,
    catalogue,
    targets,
    userId,
    lang,
    loadCart: deps.loadCart ?? loadCartItems,
    collected: emptyCollected(focus),
  };
  const tools = makeTools(turn);
  const instructions = buildInstructions({ ruleBase: rb, catalogue, page, focus, targets, profile, loggedIn: Boolean(userId), lang });

  const drafts = [];
  const modelFailures = [];
  let conversation = messages;
  let reply = null;
  let modelId = null;
  let lastProblems = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0 && deadline - Date.now() < MIN_CALL_MS) break;
    const before = copyCollected(turn.collected);
    let run;
    try {
      run = await runWithFallback(
        (model, info) => {
          turn.collected = copyCollected(before); // a failed model leaves nothing behind
          return callModel({ model, instructions, messages: conversation, tools, deadline, maxRetries: info.maxRetries });
        },
        deps.modelIds ? { ids: deps.modelIds } : undefined
      );
    } catch (error) {
      modelFailures.push(...(error.failures ?? [describeError(error)]));
      turn.collected = before;
      break;
    }
    modelFailures.push(...run.failures);
    modelId = run.modelId;
    const text = run.result.text.trim();
    const check = checkGrounded(text, {
      products: [...turn.collected.products.values()],
      cartLight: turn.collected.cart?.cartLight ?? null,
      numbers: computedNumbers(turn),
      ruleBase: rb,
      lang,
    });
    drafts.push({ model: run.modelId, ok: check.ok, checked: check.checked, problems: check.problems });
    lastProblems = check.problems;
    if (check.ok) {
      reply = text;
      break;
    }
    conversation = [...conversation, ...run.result.responseMessages, { role: "user", content: checkNote(check.problems, lang) }];
  }

  let source = "model";
  let note = null;
  if (reply === null) {
    source = "template";
    if (drafts.length) {
      note = NOTES[lang].mismatch;
      reply = fallbackReply({ focus, found: turn.collected.found, targets, cart: turn.collected.cart }, lang);
    } else {
      note = NOTES[lang].noModel;
      const f = await factsOfPage(turn, page);
      reply = f.found
        ? fallbackReply(f, lang)
        : f.cart
          ? cartReply(f.cart, lang)
          : f.focus
            ? replyFromFacts(f.focus, lang)
            : f.targets
              ? targetsReply(f.targets, lang)
              : NOTES[lang].tryAgain;
    }
  }

  const show = [...turn.collected.actions].reverse().find((a) => a.type === "show_products");
  const actions = show
    ? [
        {
          type: "show_products",
          text: show.text,
          texts: show.texts,
          total: show.total,
          query: show.query,
          products: show.productIds.map((id) => catalogue.byId.get(id)).filter(Boolean).map(listRow),
        },
      ]
    : [];

  return {
    reply,
    note,
    source,
    lang,
    model: modelId,
    modelFailures: modelFailures.map((f) => ({ model: f.model ?? null, status: f.status ?? null, error: f.error ?? null })),
    actions,
    targets,
    focus: focus ? { productId: focus.id, name: focus.name } : null,
    loggedIn: Boolean(userId),
    check: { ok: source === "model" ? true : drafts.length ? false : null, drafts: drafts.length, problems: lastProblems },
    tools: turn.collected.steps,
    ms: Date.now() - started,
    // For the action record only (assistant/log.js); the route does not send it.
    _log: { steps: turn.collected.steps, actions: turn.collected.actions },
  };
}

// ---- Routes ----------------------------------------------------------------

assistant.post("/api/assistant", optionalAuth, async (req, res) => {
  const input = parseInput(req.body);
  if (input.error) return res.status(400).json({ error: input.error });
  try {
    const userId = req.auth?.userId ?? null;
    const { _log, ...out } = await answer({ ...input, userId });
    await writeRecord(
      turnRecord({ userId, page: input.page, profile: input.profile, out, log: _log, rulesVersion: ruleBase().version })
    );
    res.json(out);
  } catch (error) {
    console.error("[assistant] turn failed", error);
    res.status(500).json({ error: "The assistant failed. Please try again." });
  }
});

assistant.post("/api/assistant/targets", async (req, res) => {
  const profile = parseProfile(req.body?.profile);
  if (!profile) return res.status(400).json({ error: "profile is required" });
  const lang = normalizeLang(req.body?.lang);
  const targets = dailyTargets(profile, undefined, lang);
  await writeRecord(targetsRecordOf({ profile, targets, lang, rulesVersion: ruleBase().version }));
  res.json(targets);
});

assistant.post("/api/assistant/cart-summary", requireAuth, async (req, res) => {
  try {
    const lang = normalizeLang(req.body?.lang);
    const profile = parseProfile(req.body?.profile);
    const targets = profile ? dailyTargets(profile, undefined, lang) : null;
    const [catalogue, items] = await Promise.all([getCatalogue(), loadCartItems(req.auth.userId)]);
    const summary = cartSummary(ruleBase(), catalogue, items, targets, lang);
    await writeRecord(
      cartRecordOf({ userId: req.auth.userId, profile, targets, summary, lang, rulesVersion: ruleBase().version })
    );
    res.json(summary);
  } catch (error) {
    console.error("[assistant] cart summary failed", error);
    res.status(500).json({ error: "Could not rate the cart" });
  }
});

export default assistant;
