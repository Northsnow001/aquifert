import fs from "node:fs";
import path from "node:path";

const srcRoot = "C:/Users/KayodeDaniel/Downloads/aquifert-trades-frontend/aquifert-trades-frontend/src";
const destRoot = "C:/development/aquifert-web/src/components/trade-design";

const copies = [
  ["components/ui", "ui"],
  ["components/features", "features"],
  ["types", "types"],
  ["lib/format.ts", "lib/format.ts"],
  ["lib/tracker.ts", "lib/tracker.ts"],
  ["lib/execution.ts", "lib/execution.ts"],
  ["data/tracker.ts", "data/tracker.ts"],
];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

for (const [from, to] of copies) {
  const source = path.join(srcRoot, from);
  const target = path.join(destRoot, to);
  if (fs.statSync(source).isDirectory()) {
    for (const file of walk(source)) {
      const rel = path.relative(source, file);
      const dest = path.join(target, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(file, dest);
    }
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
}

fs.copyFileSync(path.join(srcRoot, "components/layout/AquifertLogo.tsx"), path.join(destRoot, "AquifertLogo.tsx"));

const replacements = [
  ["@/components/ui/", "@/components/trade-design/ui/"],
  ["@/components/features/", "@/components/trade-design/features/"],
  ["@/components/layout/AquifertLogo", "@/components/trade-design/AquifertLogo"],
  ["@/lib/utils", "@/components/trade-design/cn"],
  ["@/lib/format", "@/components/trade-design/lib/format"],
  ["@/lib/tracker", "@/components/trade-design/lib/tracker"],
  ["@/lib/execution", "@/components/trade-design/lib/execution"],
  ["@/data/tracker", "@/components/trade-design/data/tracker"],
  ["@/types", "@/components/trade-design/types"],
  ["import { Link } from 'react-router-dom';", "import Link from 'next/link';"],
];

function rewrite(file) {
  let text = fs.readFileSync(file, "utf8");
  for (const [from, to] of replacements) text = text.split(from).join(to);
  if (text.includes("next/link")) text = text.replaceAll(" to=", " href=");
  fs.writeFileSync(file, text);
}

for (const file of walk(destRoot)) rewrite(file);
console.log("ported", walk(destRoot).length, "files");
