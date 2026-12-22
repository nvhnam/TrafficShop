import { parseTesco } from "./tesco.js";

export const SOURCE_ADAPTERS = {
  tesco: { parse: parseTesco },
};

export function getAdapter(name) {
  const adapter = Object.hasOwn(SOURCE_ADAPTERS, name) ? SOURCE_ADAPTERS[name] : null;
  if (!adapter) throw new Error(`Unknown catalogue adapter "${name}"`);
  return adapter;
}
