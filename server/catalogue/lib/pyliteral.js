const ESCAPES = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', "0": "\0" };

export function parsePythonPairs(text) {
  const source = String(text ?? "");
  let position = 0;

  const fail = (message) => {
    throw new Error(`${message} at ${position}`);
  };
  const skipSpace = () => {
    while (position < source.length && /\s/.test(source[position])) position += 1;
  };
  const expect = (ch) => {
    skipSpace();
    if (source[position] !== ch) fail(`expected ${ch}`);
    position += 1;
  };
  const peek = () => {
    skipSpace();
    return source[position];
  };
  const readString = () => {
    skipSpace();
    const quote = source[position];
    if (quote !== "'" && quote !== '"') fail("expected string");
    position += 1;
    let out = "";
    while (position < source.length && source[position] !== quote) {
      const ch = source[position];
      if (ch === "\\") {
        const next = source[position + 1];
        if (next === "x" && /^[0-9a-fA-F]{2}$/.test(source.slice(position + 2, position + 4))) {
          out += String.fromCharCode(parseInt(source.slice(position + 2, position + 4), 16));
          position += 4;
        } else if (next === "u" && /^[0-9a-fA-F]{4}$/.test(source.slice(position + 2, position + 6))) {
          out += String.fromCharCode(parseInt(source.slice(position + 2, position + 6), 16));
          position += 6;
        } else {
          out += Object.hasOwn(ESCAPES, next) ? ESCAPES[next] : `\\${next ?? ""}`;
          position += 2;
        }
      } else {
        out += ch;
        position += 1;
      }
    }
    if (source[position] !== quote) fail("unterminated string");
    position += 1;
    return out;
  };

  const pairs = [];
  expect("[");
  while (peek() !== "]") {
    expect("{");
    while (peek() !== "}") {
      const key = readString();
      expect(":");
      const value = readString();
      pairs.push([key, value]);
      if (peek() === ",") position += 1;
    }
    expect("}");
    if (peek() === ",") position += 1;
  }
  expect("]");
  return pairs;
}
