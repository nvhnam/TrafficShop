// API key fallback in assistant/models.js: a rate limit, a refused key or a
// time-out tries the same model with the next key; other errors go to the next model.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { apiKeys, runWithFallback, setModelFactory } from "../assistant/models.js";

const fail = (status, name = "APICallError") => Object.assign(new Error(`failed ${status ?? name}`), { name, statusCode: status });
setModelFactory((id, key) => ({ id, key }));
after(() => setModelFactory(null));

test("the main key comes first, then GEMINI_API_KEYS, without repeats", () => {
  assert.deepEqual(apiKeys({ GOOGLE_GENERATIVE_AI_API_KEY: "a", GEMINI_API_KEYS: " b, a ,c," }), ["a", "b", "c"]);
  assert.deepEqual(apiKeys({ REACT_APP_GEMINI_API_KEY: "x", GOOGLE_GENERATIVE_AI_API_KEY: "a" }), ["x"]);
  assert.deepEqual(apiKeys({}), []);
});

test("a rate limit moves to the next key of the same model, and that key goes first next time", async () => {
  const tried = [];
  const task = async (m) => {
    tried.push(`${m.id}:${m.key}`);
    if (m.key === "a") throw fail(429);
    return "ok";
  };
  const run = await runWithFallback(task, { ids: ["k1", "k2"], keys: ["a", "b", "c"] });
  assert.equal(run.result, "ok");
  assert.equal(run.modelId, "k1");
  assert.deepEqual(tried, ["k1:a", "k1:b"]);
  assert.deepEqual(run.failures.map((f) => [f.model, f.key, f.status]), [["k1", 1, 429]]);
  tried.length = 0;
  await runWithFallback(task, { ids: ["k1", "k2"], keys: ["a", "b", "c"] });
  assert.deepEqual(tried, ["k1:b"]);
});

test("a time-out tries the next key; other errors go to the next model", async () => {
  const tried = [];
  const run = await runWithFallback(
    async (m) => {
      tried.push(`${m.id}:${m.key}`);
      if (m.id === "t1" && m.key === "a") throw fail(null, "TimeoutError");
      if (m.id === "t1") throw fail(503);
      return "ok";
    },
    { ids: ["t1", "t2"], keys: ["a", "b"] }
  );
  assert.equal(run.modelId, "t2");
  assert.deepEqual(tried, ["t1:a", "t1:b", "t2:a"]);
});

test("only the very last try retries, and all keys used up gives every failure", async () => {
  const retries = [];
  await assert.rejects(
    runWithFallback(
      async (m, info) => {
        retries.push(info.maxRetries);
        throw fail(429);
      },
      { ids: ["q1", "q2"], keys: ["a", "b"] }
    ),
    (error) => error.failures.length === 4
  );
  assert.deepEqual(retries, [0, 0, 0, 1]);
});
