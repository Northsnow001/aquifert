import assert from "node:assert/strict";
import test from "node:test";
import { cleanCertificateFields, commodityOnTrade, modelFromFields, parseSupplierDocument, stripSupplierDisclaimer, supplierIdentityLeft, templateCoverage } from "./certificate-template";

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

test("a stamped supplier COA drops the echo and keeps the implementation standard as the test method", () => {
  const parsed = parseSupplierDocument("coa", `
CERTIFICATE OF ANALYSIS
Urea ammonium nitrate solution
,PSOHPHQWDWLRQ 6WDQGDUGV: NY2670-2015
Urea ammonium Sampling date
Product Name batch number 20250526
20250526
Sampling factory Sampling 王艳芳
Item Standard Result
TOTAL NITROGEN,% >=32.0 32.4
>=7.8 >= 7 . 8 8.3 8 . 3
AMMONIUM NITROGEN,%
PH,（1:250 DILUTION），% 5.5-7.5 5 . 5 - 7 . 5 5 5.8 . 8
The quality of this batch of products meets the NY2670- e q u a l i t y o f t h i s b a t c h
2015 standard.
`, { supplierName: "Risso" });
  const value = (label: string) => parsed.fields.find((field) => field.label === label)?.value ?? "";
  assert.equal(value("Commodity"), "Urea ammonium nitrate solution");
  assert.equal(value("Batch number"), "20250526");
  assert.equal(value("Sampling date"), "20250526");
  assert.match(value("Results"), /TOTAL NITROGEN \| % \| >=32\.0 \| 32\.4 \| NY2670-2015/);
  assert.match(value("Results"), /AMMONIUM NITROGEN \| % \| >=7\.8 \| 8\.3 \| NY2670-2015/);
  assert.match(value("Results"), /5\.5-7\.5 \| 5\.8 \| NY2670-2015/);
  assert.doesNotMatch(value("Results"), /quality of this batch|e q u a l i t y|王/);
  assert.equal(supplierIdentityLeft(value("Commodity") + value("Results") + value("Remarks")).length, 0);
});

test("an Aquifert template COA keeps every result on the copy", () => {
  const parsed = parseSupplierDocument("coa", `
Certificate of Analysis
COMMODITY : UREA AMMONIUM NITRATE SOLUTION (UAN)
BATCH NUMBER: 20250526
SAMPLING DATE: 26 May 2026
Item Standard Analysis Test Method
Total Nitrogen % >=32.0 32.4 NY2670-2015
pH (1:250 Dilution) 5.5 - 7.5 5.8 NY2670-2015
`);
  const results = parsed.fields.find((field) => field.label === "Results")?.value ?? "";
  assert.match(results, /Total Nitrogen \| % \| >=32\.0 \| 32\.4 \| NY2670-2015/);
  assert.match(results, /pH \(1:250 Dilution\) \| \| 5\.5-7\.5 \| 5\.8 \| NY2670-2015/);
  assert.equal(parsed.fields.find((field) => field.label === "Batch number")?.value, "20250526");
});

test("the Aquifert certificate keeps the six-column rows", () => {
  const parsed = parseSupplierDocument("coa", `
Independent Certificate of Analysis
COMMODITY: MAGNESIUM NITRATE HEXAHYDRATE PRILL
Report Number: QDAJ26052500001
Testing Completed: 7 August 2026
Issue Date: 7 August 2026
No
Test Item
Unit
Test Method
MDL
Result
1
Total Nitrogen
%
NY/T 2542-2014
/
10.82
3
pH
/
NY/T 1973-2021
/
5.62
5
As*
mg/kg
NY/T 1978-2022
Clause 5.4
0.1
ND
Remark:
ND = Not detected
*The test was carried out by an external laboratory.
`);
  const value = (label: string) => parsed.fields.find((field) => field.label === label)?.value ?? "";
  assert.equal(value("Commodity"), "MAGNESIUM NITRATE HEXAHYDRATE PRILL");
  assert.equal(value("Report number"), "QDAJ26052500001");
  assert.equal(value("Testing completed"), "7 August 2026");
  assert.equal(value("Issue date"), "7 August 2026");
  assert.match(value("Results"), /Total Nitrogen \| % \| +\| 10\.82 \| NY\/T 2542-2014/);
  assert.match(value("Results"), /pH \| +\| +\| 5\.62 \| NY\/T 1973-2021/);
  assert.match(value("Results"), /As\* \| mg\/kg \| +\| ND \| NY\/T 1978-2022 Clause 5\.4 \| 0\.1/);
  assert.match(value("Remarks"), /ND = Not detected/);
  assert.match(value("Remarks"), /\*The test was carried out by an external laboratory/);
});

test("a wrapped test method stays on its row", () => {
  const parsed = parseSupplierDocument("coa", `
COMMODITY: MAGNESIUM NITRATE HEXAHYDRATE PRILL
No Test Item Unit Test Method MDL Result
1 Total Nitrogen % NY/T 2542-2014 / 10.82
4 Solubility at 20C g/l In house method / 2847
NY/T 1978-2022
5 As* mg/kg 0.1 ND
Clause 5.4
`);
  const results = parsed.fields.find((field) => field.label === "Results")?.value ?? "";
  assert.match(results, /Total Nitrogen \| % \| +\| 10\.82 \| NY\/T 2542-2014/);
  assert.match(results, /Solubility at 20C \| g\/l \| +\| 2847 \| In house method/);
  assert.match(results, /As\* \| mg\/kg \| +\| ND \| NY\/T 1978-2022 Clause 5\.4 \| 0\.1/);
});

test("the commodity on the copy is the product on the trade", () => {
  assert.equal(commodityOnTrade("UREA AMMONIUM NITRATE SOLUTION (UAN)", "Potash"), "Potash");
  assert.equal(commodityOnTrade("UREA AMMONIUM NITRATE SOLUTION (UAN)", "Urea ammonium nitrate"), "UREA AMMONIUM NITRATE SOLUTION (UAN)");
  assert.equal(commodityOnTrade("", "Potash"), "Potash");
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
  assert.match(value("Results"), /NY2670-2015/);
  assert.match(value("Remarks"), /Total nitrogen: >=32\.0/i);
  assert.equal(value("Format"), "independent");
  assert.equal(value("Report number"), "");
  assert.doesNotMatch(value("Remarks"), /quality of this batch/i);
  assert.equal(supplierIdentityLeft(parsed.fields.map((field) => field.value).join("\n")).length, 0);
  assert.ok(parsed.removed.some((line) => /sampling location/i.test(line.removed) && line.replacement === ""));
  assert.ok(parsed.removed.some((line) => /conclusion/i.test(line.removed) && line.replacement === ""));
  const coverage = templateCoverage("coa", parsed.fields);
  assert.equal(coverage.find((row) => row.label === "Commodity")?.state, "provided");
  assert.equal(coverage.find((row) => row.label.startsWith("Results"))?.state, "provided");
  assert.equal(coverage.find((row) => row.label === "Report number")?.state, "missing");
  assert.equal(coverage.find((row) => row.label === "Remarks")?.state, "provided");
  assert.equal(coverage.find((row) => row.label === "Certification wording"), undefined);
});

test("a Magnesium Nitrate TDS keeps the sheet fields and the specification", () => {
  const parsed = parseSupplierDocument("tds", `
TECHNICAL DATA SHEET
MAGNESIUM NITRATE HEXAHYDRATE
COMMODITY Magnesium Nitrate Hexahydrate
ORIGIN China
FORMULA Mg(NO₃)₂·6H₂O
MOLECULAR WEIGHT 256.41
HS CODE 2834.29
CAS NO. 13446-18-9
PROPERTIES Monoclinic crystals. Easily soluble in water, liquid ammonia and alcohol. Liquefies
in air; burns and explodes when mixed with organics.
APPLICATION Used as a dehydrating agent in making nitrates, in incineration and in chemical
experimentation.
PACKING In 25 / 50 / 500 / 1000 kg PP/PE bags, or on customer request.
STORAGE In a cool and dry warehouse. The package must be kept sealed and protected
from moisture.
SPECIFICATION
Purity % >= 98.0
Nitrogen (N) % >= 10.7
pH 4.0 – 7.0 6.0
`);
  const value = (label: string) => parsed.fields.find((field) => field.label === label)?.value ?? "";
  assert.equal(value("Commodity"), "Magnesium Nitrate Hexahydrate");
  assert.equal(value("Origin"), "China");
  assert.match(value("Formula"), /Mg\(NO/);
  assert.equal(value("Molecular weight"), "256.41");
  assert.equal(value("HS code"), "2834.29");
  assert.equal(value("CAS number"), "13446-18-9");
  assert.match(value("Properties"), /Monoclinic crystals/);
  assert.match(value("Properties"), /mixed with organics/);
  assert.match(value("Application"), /experimentation/);
  assert.match(value("Packing"), /PP\/PE bags/);
  assert.match(value("Storage"), /from moisture/);
  assert.match(value("Specification"), /Purity \| % \| >= 98\.0/);
  assert.match(value("Specification"), /pH \| 4\.0 – 7\.0 \| 6\.0/);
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

test("a supplier disclaimer is left off the Aquifert copy", () => {
  const parsed = parseSupplierDocument(
    "tds",
    `${NITRIC}
Storage: Keep sealed in a cool place.
Disclaimer: The data are typical and are not a specification. Contact the mill for the original.
`,
  );
  const joined = parsed.fields.map((field) => field.value).join("\n");
  assert.doesNotMatch(joined, /disclaimer/i);
  assert.match(parsed.fields.find((field) => field.label === "Storage")?.value ?? "", /Keep sealed/);
  assert.equal(supplierIdentityLeft(joined).length, 0);
  const edited = stripSupplierDisclaimer("Purity | % | >= 98\nDisclaimer: issued by the supplier, not a warranty.");
  assert.equal(supplierIdentityLeft(edited).length, 0);
  assert.match(edited, /Purity/);
});

test("ticking a stored TDS drops supplier contact details and keeps the product", () => {
  const raw = ["Purity | % | >= 98", "Disclaimer: typical values. Email mill@example.cn T:0551-65616308", "Northsnow Chemicals", "Sampling location factory"].join("\n");
  const cleaned = cleanCertificateFields(
    [
      { label: "Specification", value: raw },
      { label: "Storage", value: "Keep sealed in a cool place." },
    ],
    "Northsnow Chemicals",
  );
  const joined = cleaned.map((field) => field.value).join("\n");
  assert.match(joined, /Purity/);
  assert.match(joined, /Keep sealed/);
  assert.doesNotMatch(joined, /disclaimer|example\.cn|0551|Northsnow|sampling location/i);
  assert.equal(supplierIdentityLeft(raw).length, 0);
});

test("edited TDS fields are what the Aquifert copy is built from", () => {
  const model = modelFromFields("tds", [
    { label: "Commodity", value: "Potash" },
    { label: "Origin", value: "China" },
    { label: "Formula", value: "Mg(NO3)2.6H2O" },
    { label: "Molecular weight", value: "256.41" },
    { label: "Packing", value: "Pallets" },
    { label: "Properties", value: "Monoclinic crystals." },
    { label: "Application", value: "Used as a dehydrating agent." },
    { label: "Storage", value: "Keep sealed." },
    { label: "Specification", value: "Purity | % | >= 98.0\nNitrogen (N) | % | >= 10.7" },
  ]);
  assert.equal(model.commodity, "Potash");
  assert.equal(model.meta.find((item) => item.label === "Origin")?.value, "China");
  assert.equal(model.meta.find((item) => item.label === "Formula")?.value, "Mg(NO3)2.6H2O");
  assert.equal(model.meta.find((item) => item.label === "Molecular weight")?.value, "256.41");
  assert.equal(model.meta.find((item) => item.label === "Packing")?.value, "Pallets");
  assert.equal(model.meta.find((item) => item.label === "Properties")?.value, "Monoclinic crystals.");
  assert.equal(model.meta.find((item) => item.label === "Application")?.value, "Used as a dehydrating agent.");
  assert.equal(model.meta.find((item) => item.label === "Storage")?.value, "Keep sealed.");
  assert.deepEqual(model.rows.map((row) => [row.item, row.unit, row.standard]), [
    ["Purity", "%", ">= 98.0"],
    ["Nitrogen (N)", "%", ">= 10.7"],
  ]);
});
