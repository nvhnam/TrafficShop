// The assistant's tools. Each tool runs the store's own code on the store's
// data, so the model only puts results into words (R1). The tools record what
// they returned in turn.collected, for the reply checker (R3) and the log (R5).
import { tool } from "ai";
import { z } from "zod";
import { NUTRIENTS } from "./rules.js";
import { productFacts, factsForModel } from "./facts.js";
import { findProducts } from "./filters.js";
import { cartSummary } from "./cart.js";

const colours = (facts) => Object.fromEntries(NUTRIENTS.map((n) => [n, facts.lights[n].colour]));

export function makeTools(turn) {
  const nutrient = z.enum(NUTRIENTS);
  const groups = turn.catalogue.groups;
  const group = groups.length ? z.enum(groups) : z.string();
  const searchHint = turn.catalogue.info?.searchHint;
  const searchWords = ["Words that must appear in the product name or brand.", searchHint].filter(Boolean).join(" ");
  const remember = (facts) => turn.collected.products.set(facts.id, facts);
  const step = (name, input) => turn.collected.steps.push({ tool: name, input });
  const describeList = (list) => `"${list.text}" (${list.total} products)`;
  const listNote = (before, found) => {
    if (!before) return null;
    if (!found.total) {
      return `The shop page still shows your earlier list ${describeList(before)}. Describe that list only, and say that this search found nothing.`;
    }
    if (JSON.stringify(before.query) === JSON.stringify(found.query)) return null;
    return (
      `The shop page now shows only this list, ${describeList(found)}. It replaced your earlier list ${describeList(before)}, which the shopper can no longer see. ` +
      "If the earlier list answers the request better, call find_products with its query again. Your reply must describe only the list of your last search."
    );
  };

  return {
    get_product_facts: tool({
      description:
        "Get the store's facts about one product: values per 100 g, amounts in a pack and a serving, " +
        "the label colour of fat, saturates, sugars and salt with the reason for each colour, " +
        "and the values that the catalogue does not have. The product on the shopper's page is already in PAGE.",
      inputSchema: z.object({ productId: z.number().int().describe("The product id") }),
      execute: async ({ productId }) => {
        step("get_product_facts", { productId });
        const product = turn.catalogue.byId.get(productId);
        if (!product) return { error: `The store has no product with id ${productId}.` };
        const facts = productFacts(turn.ruleBase, product, { notInCatalogue: turn.catalogue.notInCatalogue });
        remember(facts);
        return factsForModel(facts, turn.targets);
      },
    }),

    find_products: tool({
      description:
        "Filter and sort the store's products with the label rules, and show the result on the shop's product list. " +
        "Use it whenever the shopper asks to find, filter, sort, compare or suggest products, or asks for a healthier alternative.",
      inputSchema: z.object({
        foodGroup: group.optional().describe("One food group of the store. Leave it out to search all groups."),
        search: z
          .string()
          .max(60)
          .optional()
          .describe(searchWords),
        greenOnlyFor: z.array(nutrient).optional().describe("Nutrients that must have a green light"),
        noRedFor: z.array(nutrient).optional().describe("Nutrients that must not have a red light"),
        sortBy: z.enum(["energy", "fat", "saturates", "sugars", "salt"]).optional().describe("Sort by this value per 100 g"),
        order: z.enum(["asc", "desc"]).optional().describe("asc: lowest first (default). desc: highest first."),
      }),
      execute: async (input) => {
        step("find_products", input);
        const found = findProducts(turn.ruleBase, turn.catalogue, input, turn.lang);
        if (!found.ok) return { error: found.problems.join("; "), foodGroups: found.foodGroups };
        found.top.forEach(remember);
        const before = turn.collected.actions.at(-1) ?? null;
        const note = listNote(before, found);
        turn.collected.found = found;
        if (found.total) {
          turn.collected.actions.push({
            type: "show_products",
            text: found.text,
            texts: found.texts,
            total: found.total,
            productIds: found.productIds,
            query: found.query,
          });
        }
        return {
          matches: found.total,
          searched: found.searched,
          query: found.text,
          shownOnTheShopList: found.total > 0,
          ...(note ? { listNote: note } : {}),
          message: found.message,
          firstProducts: found.top.map((f) => ({
            productId: f.id,
            name: f.name,
            brand: f.brand,
            foodGroup: f.group,
            energyKcalPer100: f.per100.energyKcal,
            labelColours: colours(f),
            price: f.price,
          })),
        };
      },
    }),

    get_daily_targets: tool({
      description:
        "Get the shopper's daily energy target. The store computes it from the profile with a published equation and returns the working. Never compute targets yourself.",
      inputSchema: z.object({}),
      execute: async () => {
        step("get_daily_targets", {});
        return turn.targets ?? { ok: false, message: "The shopper has not filled in the profile yet." };
      },
    }),

    get_cart_summary: tool({
      description:
        "Get the shopper's cart: the items, the energy of whole packs and its share of the daily maximum, " +
        "the mean energy per 100 g of the items, and a traffic light for the whole cart (per 100 g of everything in it).",
      inputSchema: z.object({}),
      execute: async () => {
        step("get_cart_summary", {});
        if (!turn.userId) return { error: "The shopper is not logged in, so the store cannot see the cart." };
        const items = await turn.loadCart(turn.userId);
        const summary = cartSummary(turn.ruleBase, turn.catalogue, items, turn.targets, turn.lang);
        turn.collected.cart = summary;
        return summary;
      },
    }),
  };
}

// Numbers that code computed in this turn, which a reply may repeat.
export function computedNumbers(turn) {
  const out = [];
  const add = (value, unit, extra = {}) => {
    if (value != null && Number.isFinite(Number(value))) out.push({ value: Number(value), unit, ...extra });
  };
  const addMoney = (amount, currency) => {
    if (amount != null && currency) add(Math.round(Number(amount) * 100) / 100, "price", { currency });
  };
  const t = turn.targets;
  if (t?.ok) {
    for (const v of [t.bmr, t.need, t.min, t.max]) add(v, "kcal");
    for (const line of t.trace) {
      for (const m of line.matchAll(/(\d+(?:\.\d+)?)%/g)) add(m[1], "%");
      for (const m of line.matchAll(/(\d[\d,]*)\s*kcal/g)) add(m[1].replace(/,/g, ""), "kcal");
    }
  }
  for (const f of turn.collected.products.values()) {
    const share = turn.targets?.ok && f.energy.pack.kcal != null && turn.targets.max ? Math.round((f.energy.pack.kcal / turn.targets.max) * 100) : null;
    add(share, "%");
  }
  const c = turn.collected.cart;
  if (c) {
    add(c.energyOfPacksKcal, "kcal");
    add(c.meanEnergyDensityKcalPer100g, "kcal");
    add(c.shareOfDailyMaximumPercent, "%");
    if (c.dailyTarget) {
      add(c.dailyTarget.min, "kcal");
      add(c.dailyTarget.max, "kcal");
    }
    for (const t of c.totalPrice ?? []) addMoney(t.amount, t.currency);
    for (const it of c.items) {
      if (it.price) {
        addMoney(it.price.amount, it.price.currency);
        addMoney(it.price.amount * it.quantity, it.price.currency);
      }
      add(it.packKcal, "kcal");
      add(it.kcalPer100, "kcal");
      if (it.packKcal != null) add(it.packKcal * it.quantity, "kcal");
    }
  }
  return out;
}
