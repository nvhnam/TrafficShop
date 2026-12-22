import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = path.join(serverRoot, "config", "catalogue-sources.json");

const DEFAULT_PROVIDERS = {
  mysql: async () => (await import("./mysql-provider.js")).createMysqlProvider,
  file: async () => (await import("./file-provider.js")).createFileProvider,
};

let providers = DEFAULT_PROVIDERS;
let configOverride = null;
let instance = null;

const loadConfig = () => configOverride ?? JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));

function resolveSource() {
  const config = loadConfig();
  const wanted = (process.env.CATALOGUE_SOURCE ?? "").trim().toLowerCase();
  const name = wanted || config.default;
  const entry = config.sources?.[name];
  if (!entry) {
    const known = Object.keys(config.sources ?? {}).join(", ");
    throw new Error(`Unknown catalogue source "${name}". Known sources: ${known}`);
  }
  return { name, entry };
}

export function activeSource() {
  return resolveSource().name;
}

async function create() {
  const { name, entry } = resolveSource();
  const load = providers[entry.provider];
  if (!load) {
    throw new Error(`Catalogue source "${name}" uses unknown provider "${entry.provider}"`);
  }
  const factory = await load();
  const repository = await factory({ name, entry, serverRoot });
  const invalidateProvider = repository.invalidate;
  repository.invalidate = (...args) => {
    const result = typeof invalidateProvider === "function" ? invalidateProvider.apply(repository, args) : undefined;
    for (const listener of [...invalidateListeners]) listener();
    return result;
  };
  return repository;
}

const invalidateListeners = new Set();

export function onCatalogueInvalidate(listener) {
  invalidateListeners.add(listener);
  return () => invalidateListeners.delete(listener);
}

export function getRepository() {
  if (!instance) {
    instance = create().catch((error) => {
      instance = null;
      throw error;
    });
  }
  return instance;
}

export async function readOnlyGuard(req, res, next) {
  try {
    const repository = await getRepository();
    if ((await repository.info()).readOnly) {
      return res.status(409).json({ message: "catalogue is read-only" });
    }
    next();
  } catch (error) {
    console.error("Error:", error);
    res.status(500).send(error.message);
  }
}

export function resetRepositoryForTests({ providers: override, config } = {}) {
  providers = override ?? DEFAULT_PROVIDERS;
  configOverride = config ?? null;
  instance = null;
}
