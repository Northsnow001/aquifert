import assert from "node:assert/strict";
import test from "node:test";
import { parseSupplierDocument, supplierIdentityLeft, templateCoverage } from "./certificate-template";

const RISSO = `
CERTIFICATE OF ANALYSIS
Urea ammonium nitrate solution
Implementation standard NY2670-2015
batch number 20250526
Sampling date 20250526
Sampling location factory
Sampling personnel 王艳芳
TOTAL NITROGEN,% >=32.0 32.4
AMIDE NITROGEN% >=15.5 15.8
NITRATE NITROGEN% >=7.5 8.3
AMMONIUM NITROGEN% >=7.5 8.3
PH VALUE 5.5-7.0 5.8
WATER INSOLUBLE,% <=0.5 0.03
BIURET,% <=0.5 0.2
IN CONCLUSION, The quality of this batch of products meets the NY2670-2015 standard.
`;

const NITRIC = `
RM 06,13A/F SOUTH TOWER HONGKONG
athena@longseng.com.cn
T:0551-65616308 M:+86 17333093290
Product Name: Nitric Acid 56%
Chemical Formula: HNO3
Molecular Weight: 63.01
CAS Number: 7697-37-2
Description: Nitric acid solution for industrial use
UN No.: 2031
IMDG Class: 8
Approved Packing: UN-certified HDPE drums
HNO3 min 56.0%
Density 1.3393 g/cm3
Boiling point 121 C
Sulphate 8-12ppm
Chloride <=20ppm
Iron <5ppm
`;

test("a two-product supplier COA keeps both grades and the analysis table", () => {
  const parsed = parseSupplierDocument("coa", `
SDLOMON
川发农化
APPLICATION S
MONOAMMONIUM PHOSPHATE MAP 12-61-00
MONOPOTASSIUM PHOSPHATE MKP 00-52-34
TECHNICAL DATA SHEET
No Item Unit MAP 12-61-00 MKP 00-52-34
1 Appearance White crystal White crystal
2 Total nutrients % 61 52
3 P2O5 % 61 52
`, { supplierName: "SDLOMON" });
  const value = (label: string) => parsed.fields.find((field) => field.label === label)?.value ?? "";
  assert.match(value("Commodity"), /MONOAMMONIUM PHOSPHATE MAP 12-61-00/);
  assert.match(value("Commodity"), /MONOPOTASSIUM PHOSPHATE MKP 00-52-34/);
  assert.doesNotMatch(value("Commodity"), /APPLICATION/i);
  assert.match(value("Results"), /Appearance/);
  assert.match(value("Results"), /White crystal/);
  assert.match(value("Results"), /Total nutrients/);
  assert.match(value("Results"), /61/);
  assert.match(value("Results"), /52/);
  assert.match(value("Results"), /P2O5/);
  assert.equal(supplierIdentityLeft(parsed.fields.map((field) => field.value).join("\n")).length, 0);
});

test("a supplier COA table is read when each cell is on its own line", () => {
  const parsed = parseSupplierDocument("coa", `
MONOAMMONIUM PHOSPHATE MAP 12-61-00
1
Appearance
White crystal
White crystal
2
Total nutrients
%
61
52
`);
  const results = parsed.fields.find((field) => field.label === "Results")?.value ?? "";
  assert.match(results, /Appearance/);
  assert.match(results, /White crystal/);
  assert.match(results, /Total nutrients/);
  assert.match(results, /61/);
  assert.match(results, /52/);
});

test("a supplier COA is rewritten into the Aquifert sections", () => {
  const parsed = parseSupplierDocument("coa", RISSO, { supplierName: "Risso" });
  const value = (label: string) => parsed.fields.find((field) => field.label === label)?.value ?? "";
  assert.equal(value("Commodity"), "Urea ammonium nitrate solution");
  assert.equal(value("Batch number"), "20250526");
  assert.match(value("Sampling date"), /20250526/);
  assert.match(value("Results"), /Total nitrogen/i);
  assert.match(value("Results"), /32\.4/);
  assert.equal(supplierIdentityLeft(parsed.fields.map((field) => field.value).join("\n")).length, 0);
  assert.ok(parsed.removed.some((line) => /sampling location/i.test(line.removed) && line.replacement === ""));
  assert.ok(parsed.removed.some((line) => /conclusion/i.test(line.removed) && /ANLAYSIS/.test(line.replacement)));
  const coverage = templateCoverage("coa", parsed.fields);
  assert.equal(coverage.find((row) => row.label === "Commodity")?.state, "provided");
  assert.equal(coverage.find((row) => row.label.startsWith("Results"))?.state, "provided");
  assert.equal(coverage.find((row) => row.label === "Certification wording")?.state, "template");
});

test("a supplier TDS table is read when each cell is on its own line", () => {
  const parsed = parseSupplierDocument("tds", `
J&E GROUP
TOWER B, 8/F TEL: +86 28 6782 7508 EMAIL: BD@SOLOMON.COM
NITRIC ACID 56%
Technical Analysis
Chemical & Physical Properties
HNO3 concentration
Min 55.0%
Appearance
Clear transparent colorless liquid
Density at 20°C
1.345 g/cm³
`, { supplierName: "J&E" });
  const value = (label: string) => parsed.fields.find((field) => field.label === label)?.value ?? "";
  assert.equal(value("Commodity"), "NITRIC ACID 56%");
  assert.match(value("Specification"), /HNO3 concentration/);
  assert.match(value("Specification"), /min 55\.0%/);
  assert.match(value("Specification"), /Appearance/);
  assert.match(value("Specification"), /Clear transparent colorless liquid/);
  assert.match(value("Specification"), /Density at 20 C/);
  assert.match(value("Specification"), /1\.345 g\/cm3/);
  assert.equal(value("Properties"), "Clear transparent colorless liquid");
  assert.equal(supplierIdentityLeft(parsed.fields.map((field) => field.value).join("\n")).length, 0);
});

test("a supplier TDS table is read when the item and value share a line", () => {
  const parsed = parseSupplierDocument("tds", `
NITRIC ACID 56%
Chemical & Physical Properties
HNO3 concentration Min 55.0%
Appearance Clear transparent colorless liquid
Density at 20°C 1.345 g/cm³
`);
  const spec = parsed.fields.find((field) => field.label === "Specification")?.value ?? "";
  assert.match(spec, /HNO3 concentration/);
  assert.match(spec, /Appearance/);
  assert.match(spec, /1\.345 g\/cm3/);
});

test("a supplier TDS keeps product facts and flags sections the upload did not contain", () => {
  const parsed = parseSupplierDocument("tds", NITRIC);
  const value = (label: string) => parsed.fields.find((field) => field.label === label)?.value ?? "";
  assert.equal(value("Commodity"), "Nitric Acid 56%");
  assert.equal(value("Formula"), "HNO3");
  assert.equal(value("Molecular weight"), "63.01");
  assert.equal(value("CAS number"), "7697-37-2");
  assert.match(value("Packing"), /HDPE/);
  assert.match(value("Specification"), /HNO3/);
  assert.equal(value("Origin"), "");
  assert.equal(value("HS code"), "");
  assert.equal(supplierIdentityLeft(parsed.fields.map((field) => field.value).join("\n")).length, 0);
  const coverage = templateCoverage("tds", parsed.fields);
  assert.equal(coverage.find((row) => row.label === "Origin")?.state, "missing");
  assert.equal(coverage.find((row) => row.label === "HS code")?.state, "missing");
  assert.equal(coverage.find((row) => row.label === "CAS number")?.state, "provided");
});
