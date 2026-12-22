const NUMBER = "(\\d+(?:\\.\\d+)?|\\.\\d+)";
const UNIT = "(kg|g|ml|cl|ltr|litres?|l)";
const SINGLE = new RegExp(`^${NUMBER}${UNIT}$`);
const MULTIPLE = new RegExp(`^(\\d+)x${NUMBER}${UNIT}$`);
const PREFIX = /^pack\s*size\s*:?/i;

const UNIT_ALIASES = { ltr: "l", litre: "l", litres: "l" };

const formatNumber = (value) => String(+value.toFixed(3));

function canonicalUnit(value, unit) {
  const name = UNIT_ALIASES[unit] ?? unit;
  if (name === "cl") return { value: value * 10, unit: "ml" };
  return { value, unit: name };
}

export function parseSize(text) {
  if (typeof text !== "string") return null;
  const cleaned = text.replace(PREFIX, "").replace(/\s+/g, "").toLowerCase();
  const multiple = cleaned.match(MULTIPLE);
  const single = cleaned.match(SINGLE);
  let value;
  let unit;
  if (multiple) {
    value = parseInt(multiple[1], 10) * parseFloat(multiple[2]);
    unit = multiple[3];
  } else if (single) {
    value = parseFloat(single[1]);
    unit = single[2];
  } else {
    return null;
  }
  const result = canonicalUnit(value, unit);
  if (!Number.isFinite(result.value) || result.value <= 0) return null;
  return { value: +result.value.toFixed(3), unit: result.unit };
}

export function formatSize(value, unit) {
  return `${formatNumber(value)}${unit}`;
}

export function normaliseSize(text) {
  const size = parseSize(text);
  return size ? formatSize(size.value, size.unit) : null;
}
