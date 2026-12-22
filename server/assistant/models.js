// Gemini models with fallback. GEMINI_MODELS lists the model ids in order,
// separated by commas. When a model fails (rate limit, overload, an unknown id
// or any other error), the same request goes to the next model. With several
// API keys (GEMINI_API_KEYS), a rate limit or a time-out first tries the same
// model with the next key.
import { createGoogleGenerativeAI } from "@ai-sdk/google";

// The two stable Flash models that Google recommends for new projects
//.
export const DEFAULT_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

export function modelIds(env = process.env) {
  const list = String(env.GEMINI_MODELS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length ? list : DEFAULT_MODELS;
}

// API keys in order: the main key, then GEMINI_API_KEYS (comma-separated).
export function apiKeys(env = process.env) {
  const main = env.REACT_APP_GEMINI_API_KEY ?? env.GOOGLE_GENERATIVE_AI_API_KEY;
  const extra = String(env.GEMINI_API_KEYS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set([main, ...extra].filter(Boolean))];
}

const providers = new Map();
const google = (apiKey) => {
  if (!providers.has(apiKey)) providers.set(apiKey, createGoogleGenerativeAI({ apiKey }));
  return providers.get(apiKey);
};

const defaultFactory = (id, apiKey) => google(apiKey)(id);
let makeModel = defaultFactory;

// A key that hit its quota (429) or was refused (401, 403) for a model is
// tried last for that model from then on: quotas are per project and model.
const keyStart = new Map();
const KEY_REFUSED = new Set([401, 403, 429]);
const isTimeout = (d) => /Timeout/i.test(`${d.error} ${d.message}`);

// Tests replace the models with mocks.
export function setModelFactory(fn) {
  makeModel = fn ?? defaultFactory;
}

export function describeError(error) {
  const status = error?.statusCode ?? error?.lastError?.statusCode ?? error?.cause?.statusCode ?? null;
  return { error: error?.name ?? "Error", status, message: String(error?.message ?? error).slice(0, 200) };
}

// Runs task(model, info) with each model in turn until one succeeds. Within a
// model, a rate limit, a refused key or a time-out moves the request to the
// next API key; any other error moves it to the next model.
// info.maxRetries: 0 for every try but the last key of the last model, so that
// a rate limit moves the request on at once instead of waiting for retries.
// Mock factories (tests, dry runs) get one try per model and no key, unless
// the caller passes keys.
export async function runWithFallback(task, { ids = modelIds(), keys = makeModel === defaultFactory ? apiKeys() : [] } = {}) {
  const failures = [];
  const n = Math.max(keys.length, 1);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const isLastModel = i === ids.length - 1;
    const start = keyStart.get(id) ?? 0;
    for (let k = 0; k < n; k++) {
      const keyIndex = (start + k) % n;
      const isLastKey = k === n - 1;
      const isLast = isLastModel && isLastKey;
      try {
        const result = await task(makeModel(id, keys[keyIndex]), { id, isLast, maxRetries: isLast ? 1 : 0 });
        return { result, modelId: id, failures };
      } catch (error) {
        if (error?.name === "AbortError") throw error;
        const d = describeError(error);
        const keyNote = keys.length > 1 ? { key: keyIndex + 1 } : {};
        failures.push({ model: id, ...keyNote, ...d });
        const nextKey = !isLastKey && (KEY_REFUSED.has(d.status) || isTimeout(d));
        if (KEY_REFUSED.has(d.status) && keys.length > 1) keyStart.set(id, (keyIndex + 1) % n);
        const label = keys.length > 1 ? `${id} (key ${keyIndex + 1})` : id;
        const next = nextKey ? `trying key ${((keyIndex + 1) % n) + 1}` : isLastModel ? "no model left" : `trying ${ids[i + 1]}`;
        console.warn(`[assistant] ${label} failed (${d.status ?? d.error}), ${next}`);
        if (!nextKey) break;
      }
    }
  }
  const error = new Error(`All models failed: ${failures.map((f) => `${f.model} (${f.status ?? f.error})`).join(", ")}`);
  error.failures = failures;
  throw error;
}
