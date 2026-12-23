/** Product name versus fertiliser specification. Matching and onboarding use the product name. */

export type CatalogueName = {
  id: string;
  name: string;
  category: string;
  synonyms: string[];
};

export type FamilyProduct = CatalogueName & {
  family: string;
  specification: string;
  memberIds: string[];
};

export type CatalogueRow = {
  id: string;
  code: string;
  name: string;
  grade: string;
  notes: string;
};

export type CatalogueGroup = {
  product: string;
  headerId: string;
  specifications: { id: string; code: string; specification: string; notes: string; name: string }[];
};

const FAMILIES = [
  "Ammonium Sulphate",
  "Ammonium Nitrate",
  "Calcium Nitrate",
  "Magnesium Nitrate",
  "Magnesium Sulphate",
  "Potassium Nitrate",
  "Potassium Sulphate",
  "Potassium Magnesium Sulphate",
  "Zinc Sulphate",
  "Iron Sulphate",
  "Manganese Sulphate",
  "Sodium Nitrate",
  "Urea Phosphate",
  "Sulphur Coated Urea",
  "Methylene Urea",
  "Technical Urea",
  "Tech Urea",
  "Rock Phosphate",
  "Phos Acid",
  "Kieserite",
  "MAP/DAP",
  "MKP",
  "MAP",
  "MCP",
  "DAP",
  "MOP",
  "NPK",
  "NPS",
  "SOP",
  "SSP",
  "TSP",
  "UAN",
  "CAN",
  "APP",
  "ASN",
  "NP",
  "UP",
  "Urea",
].sort((a, b) => b.length - a.length);

function clean(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function key(value: string) {
  return clean(value).toLowerCase();
}

export function splitCatalogueName(name: string): { product: string; specification: string } {
  const raw = clean(name);
  if (!raw) return { product: "", specification: "" };
  const lower = raw.toLowerCase();

  const ureaForm = lower.match(/^(prilled|granular|gran)\s+urea$/) || lower.match(/^urea\s+(prilled|prills|granular|gran)$/);
  if (ureaForm) return { product: "Urea", specification: clean(raw.replace(/urea/i, "").trim()) };

  for (const family of FAMILIES) {
    const familyKey = family.toLowerCase();
    if (lower === familyKey) return { product: family, specification: "" };
    if (!lower.startsWith(familyKey)) continue;
    const next = raw.slice(family.length, family.length + 1);
    if (next && !/[\s(]/.test(next) && !/\d/.test(next)) continue;
    const rest = clean(raw.slice(family.length).replace(/^[\s(/-]+/, "").replace(/[)]+$/, ""));
    if (!rest) return { product: family, specification: "" };
    return { product: family, specification: rest };
  }

  const tail = raw.match(/^(.{2,}?)\s+((?:prilled|granular|powder|crystalline)\b.*|\d+(?:\.\d+)?\s*%.*|\d{1,2}\s*[-–]\s*\d{1,2}(?:\s*[-–]\s*\d{1,2})?.*)$/i);
  if (tail) return { product: clean(tail[1]), specification: clean(tail[2]) };
  return { product: raw, specification: "" };
}

export function familyKey(name: string) {
  return key(splitCatalogueName(name).product);
}

export function catalogueLabel(product: string, specification: string) {
  const family = clean(product);
  const spec = clean(specification);
  if (!family) return "";
  if (!spec) return family;
  if (key(spec).startsWith(key(family))) return spec;
  return `${family} ${spec}`;
}

export function familyCatalogue(rows: CatalogueName[]): FamilyProduct[] {
  const groups = new Map<string, CatalogueName[]>();
  for (const row of rows) {
    const family = splitCatalogueName(row.name).product || row.name;
    const id = key(family);
    const list = groups.get(id) ?? [];
    list.push(row);
    groups.set(id, list);
  }
  return [...groups.values()].map((members) => {
    const family = splitCatalogueName(members[0].name).product || members[0].name;
    const exact = members.find((item) => key(item.name) === key(family));
    const canonical = exact ?? members[0];
    const synonyms = new Set<string>();
    for (const member of members) {
      if (key(member.name) !== key(family)) synonyms.add(member.name);
      for (const synonym of member.synonyms) synonyms.add(synonym);
    }
    return {
      id: canonical.id,
      name: family,
      category: canonical.category,
      synonyms: [...synonyms],
      family,
      specification: "",
      memberIds: members.map((item) => item.id),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

export function familyIdFor(rows: CatalogueName[], productId: string, label: string) {
  const families = familyCatalogue(rows);
  if (productId) {
    const hit = families.find((item) => item.memberIds.includes(productId) || item.id === productId);
    if (hit) return hit.id;
  }
  const written = familyKey(label) || key(label);
  if (!written) return "";
  const named = families.find((item) => key(item.name) === written);
  if (named) return named.id;
  const split = familyKey(splitCatalogueName(label).product);
  return families.find((item) => key(item.name) === split)?.id ?? "";
}

export function mapCapabilitiesToFamily<T extends { productId: string }>(rows: CatalogueName[], capabilities: T[]): T[] {
  const families = familyCatalogue(rows);
  return capabilities.map((item) => {
    const family = families.find((entry) => entry.memberIds.includes(item.productId) || entry.id === item.productId);
    return family ? { ...item, productId: family.id } : item;
  });
}

export function groupCatalogue(rows: CatalogueRow[]): CatalogueGroup[] {
  const groups = new Map<string, CatalogueGroup>();
  for (const row of rows) {
    const split = splitCatalogueName(row.name);
    const product = split.product || row.name;
    const id = key(product);
    const group = groups.get(id) ?? { product, headerId: "", specifications: [] };
    const specification = clean(row.grade) || split.specification;
    if (!specification) group.headerId = row.id;
    else group.specifications.push({ id: row.id, code: row.code, specification, notes: row.notes, name: row.name });
    groups.set(id, group);
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      specifications: group.specifications.sort((a, b) => a.specification.localeCompare(b.specification, undefined, { numeric: true })),
    }))
    .sort((a, b) => a.product.localeCompare(b.product));
}
