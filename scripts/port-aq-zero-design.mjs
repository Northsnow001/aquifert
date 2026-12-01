import fs from "node:fs";
import path from "node:path";

const srcRoot = "C:/Users/KayodeDaniel/Downloads/aquifert-aqzero-frontend/aquifert-aqzero-frontend/src";
const destRoot = "C:/development/aquifert-web/src/components/aq-zero-design";

const copies = ["components/ui", "components/features", "components/layout", "types", "lib", "data", "hooks"];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

for (const from of copies) {
  const source = path.join(srcRoot, from);
  const target = path.join(destRoot, from.replace("components/", ""));
  for (const file of walk(source)) {
    const rel = path.relative(source, file);
    const dest = path.join(target, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(file, dest);
  }
}

const replacements = [
  ["@/components/ui/", "@/components/aq-zero-design/ui/"],
  ["@/components/features/", "@/components/aq-zero-design/features/"],
  ["@/components/layout/", "@/components/aq-zero-design/layout/"],
  ["@/lib/utils", "@/components/aq-zero-design/lib/utils"],
  ["@/lib/format", "@/components/aq-zero-design/lib/format"],
  ["@/lib/charts", "@/components/aq-zero-design/lib/charts"],
  ["@/lib/pricing", "@/components/aq-zero-design/lib/pricing"],
  ["@/lib/replyChecks", "@/components/aq-zero-design/lib/replyChecks"],
  ["@/lib/tone", "@/components/aq-zero-design/lib/tone"],
  ["@/data/", "@/components/aq-zero-design/data/"],
  ["@/types", "@/components/aq-zero-design/types"],
  ["@/hooks/", "@/components/aq-zero-design/hooks/"],
  ["import { Link } from 'react-router-dom';", "import Link from 'next/link';"],
];

for (const file of walk(destRoot)) {
  let text = fs.readFileSync(file, "utf8");
  for (const [from, to] of replacements) text = text.split(from).join(to);
  if (text.includes("next/link")) text = text.replaceAll(" to=", " href=");
  text = text.replaceAll("/images/product-", "/assets/images/product-");
  text = text.replaceAll("/images/news-", "/assets/images/news-");
  fs.writeFileSync(file, text);
}

console.log("ported", walk(destRoot).length, "files");
