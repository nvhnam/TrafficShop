// R1 and R2 for the daily targets: code computes them, with the working.
import test from "node:test";
import assert from "node:assert/strict";
import { dailyTargets, normalizeProfile } from "../assistant/targets.js";

const man = { age: 24, gender: "male", height: 170, weight: 65 };

test("the bmr policy gives the BMR-based ranges", () => {
  const t = dailyTargets({ ...man, goal: "loseWeight" }, "bmr");
  assert.equal(t.ok, true);
  assert.equal(t.bmr, 1598);
  assert.equal(t.min, 1198);
  assert.equal(t.max, 1358);
  assert.match(t.trace[0], /BMR = 10 x 65 kg \+ 6.25 x 170 cm - 5 x 24 years \+ 5 = 1598 kcal per day/);
  assert.match(t.trace.at(-1), /15 to 25% below BMR, so 1198 to 1358 kcal per day/);
});

test("the activity policy multiplies the BMR and says when it assumed the activity", () => {
  const sedentary = dailyTargets({ ...man, goal: "maintainWeight" }, "activity");
  assert.equal(sedentary.activity, "sedentary");
  assert.equal(sedentary.need, Math.round(1597.5 * 1.2));
  assert.equal(sedentary.min, sedentary.need);
  assert.match(sedentary.trace[1], /assumed because the profile has no activity level/);
  const moderate = dailyTargets({ ...man, goal: "gainWeight", activity: "moderate" }, "activity");
  assert.equal(moderate.need, Math.round(1597.5 * 1.55));
  assert.equal(moderate.min, Math.round(1597.5 * 1.55 * 1.1));
  assert.equal(moderate.max, Math.round(1597.5 * 1.55 * 1.15));
  assert.doesNotMatch(moderate.trace[1], /assumed/);
});

test("weight loss never goes below the common minimum", () => {
  const t = dailyTargets({ age: 60, gender: "female", height: 150, weight: 45, goal: "loseWeight" }, "activity");
  assert.equal(t.min, 1200);
  assert.equal(t.max, 1200);
  assert.match(t.trace.at(-1), /Raised to at least 1200 kcal per day/);
});

test("a profile with gaps gets the list of what is missing (R4)", () => {
  const t = dailyTargets({ age: 15, height: 170, weight: 65, goal: "loseWeight" });
  assert.equal(t.ok, false);
  assert.deepEqual(t.missing, ["age from 18 to 100 years (the equation is for adults)", "gender, male or female (the equation needs it)"]);
  assert.match(t.message, /the profile needs/);
});

test("the store's form values are understood", () => {
  assert.equal(normalizeProfile({ ...man, goal: "Lose weight" }).goal, "loseWeight");
  assert.equal(normalizeProfile({ ...man, gender: "Male", goal: "none" }).sex, "male");
  assert.equal(normalizeProfile({ ...man, goal: "maintainWeight", activity: "athlete" }).activity, null);
});
