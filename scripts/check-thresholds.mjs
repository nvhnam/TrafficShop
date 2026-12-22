// Verifies that the server's label rules equal the client's.
// Run: node scripts/check-thresholds.mjs
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

const read = (rel) =>
  JSON.parse(fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8"));

const server = read("../server/config/thresholds.json");
const client = read(
  "../client/src/Components/Visualization/Colors/thresholds.json"
);

const NUTRIENTS = ["fat", "saturates", "sugars", "salt"];
const KEYS = ["LOW", "MEDIUM", "HIGH_100G", "HIGH_PORTION"];
const errors = [];

// The client file must be complete: both units, every nutrient and key, and
// the portion cut-offs (the per-portion limit applies to servings above them).
for (const unit of ["grams", "ml"]) {
  for (const n of NUTRIENTS) {
    for (const key of KEYS) {
      if (typeof client[unit]?.[n]?.[key] !== "number") errors.push(`client: ${unit}.${n}.${key} is not a number`);
    }
    if (client[unit]?.[n] && client[unit][n].MEDIUM !== client[unit][n].HIGH_100G) {
      errors.push(`client: ${unit}.${n}.MEDIUM must equal HIGH_100G`);
    }
  }
  if (typeof client.portionOver?.[unit] !== "number") errors.push(`client: portionOver.${unit} is not a number`);
}
if (typeof client.version !== "string" || !client.version) errors.push("client: version is missing");

// The server's label block must be the same rules.
if (!server.label) errors.push("server: missing the 'label' block");
else if (!isDeepStrictEqual(server.label, client)) {
  for (const k of new Set([...Object.keys(server.label), ...Object.keys(client)])) {
    if (!isDeepStrictEqual(server.label[k], client[k])) errors.push(`label.${k}: server and client differ`);
  }
}

if (errors.length) {
  for (const e of errors) console.error("MISMATCH " + e);
  process.exit(1);
}
console.log(`OK: server and client label rules match (${client.version})`);
