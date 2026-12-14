/** Products a supplier can supply. The RFQ push uses this list. */

const ALIASES: Record<string, string[]> = {
  dap: ["dap", "diammonium phosphate", "di-ammonium phosphate"],
  map: ["map", "monoammonium phosphate", "mono-ammonium phosphate"],
  mop: ["mop", "muriate of potash", "potassium chloride"],
  urea: ["urea"],
  can: ["can", "calcium ammonium nitrate"],
  an: ["an", "ammonium nitrate"],
  as: ["as", "ammonium sulphate", "ammonium sulfate"],
  tsp: ["tsp", "triple superphosphate", "triple super phosphate"],
  ssp: ["ssp", "single superphosphate", "single super phosphate"],
  npk: ["npk"],
  sop: ["sop", "sulphate of potash", "sulfate of potash"],
};

export function productTokens(value: string) {
  return value
    .split(/[,;\n|/]+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2);
}

function norm(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+\s-]/g, " ").replace(/\s+/g, " ").trim();
}

function aliasHit(text: string, alias: string) {
  const name = norm(text);
  const needle = norm(alias);
  if (!name || !needle) return false;
  if (needle.length <= 3) return name === needle || name.startsWith(`${needle} `) || name.endsWith(` ${needle}`) || name.includes(` ${needle} `);
  return name === needle || name.includes(needle);
}

function keysFor(name: string) {
  const keys = new Set<string>([norm(name)]);
  for (const [key, names] of Object.entries(ALIASES)) {
    if (names.some((alias) => aliasHit(name, alias))) keys.add(key);
  }
  return keys;
}

function sameProduct(left: string, right: string) {
  const a = keysFor(left);
  const b = keysFor(right);
  for (const key of a) if (b.has(key)) return true;
  return false;
}

/** True when the supplier's product line includes the buyer's product. A blank line matches nothing. */
export function supplierCoversProduct(lineup: string, product: string) {
  const wanted = product.trim();
  if (wanted.length < 2) return false;
  return productTokens(lineup).some((item) => sameProduct(item, wanted));
}

/** A supplier message that changes the line, when it is not a price quote. */
export function lineupFromSpeech(text: string) {
  const add = text.match(/\b(?:we (?:can |also )?supply|add to (?:our |the )?(?:product )?line|please add)\b\s*[:\-]?\s*([^\n.]+)/i);
  const remove = text.match(/\b(?:no longer supply|we do not supply|we don't supply|remove|stop supplying)\b\s*[:\-]?\s*([^\n.]+)/i);
  const names = (value: string | undefined) => productTokens((value || "").replace(/\b(and|or)\b/gi, ","));
  return { add: names(add?.[1]), remove: names(remove?.[1]) };
}

/** Adds and removes products. Names already on the line are not duplicated. */
export function changeProductLine(current: string, add: string[], remove: string[]) {
  const next = productTokens(current).filter((item) => !remove.some((name) => name.trim().length >= 2 && sameProduct(item, name)));
  for (const name of add) {
    const clean = name.trim().replace(/\s+/g, " ");
    if (clean.length < 2) continue;
    if (next.some((item) => sameProduct(item, clean))) continue;
    next.push(clean);
  }
  return next.join(", ");
}
