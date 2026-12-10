import assert from "node:assert/strict";
import test from "node:test";
import { applyReportFields, linesFromItems, reportIsUseful, tidyReport } from "./certificate-text";

test("font names are not a report", () => {
  assert.equal(reportIsUseful("Adobe UCS\nAdobe UCS\nAdobe UCS"), false);
  assert.equal(tidyReport("Adobe UCS\nAppearance White crystal\nTotal Nutrients 49.0"), "Appearance White crystal\nTotal Nutrients 49.0");
});

test("text items become reading lines", () => {
  const text = linesFromItems([
    { str: "White crystal", x: 180, y: 400 },
    { str: "Appearance", x: 40, y: 400 },
    { str: "49.0", x: 180, y: 380 },
    { str: "Total Nutrients", x: 40, y: 380 },
  ]);
  assert.equal(text, "Appearance White crystal\nTotal Nutrients 49.0");
});

test("an empty template takes the report, and a saved product stays", () => {
  const fields = applyReportFields(
    ["Product", "Appearance", "Composition"],
    "Appearance White crystal\nTotal Nutrients wt% 49.0\nMoisture 0.3",
    [{ label: "Product", value: "DAP7" }, { label: "Composition", value: "Adobe UCS" }],
    "Composition",
  );
  assert.deepEqual(fields, [
    { label: "Product", value: "DAP7" },
    { label: "Appearance", value: "White crystal" },
    { label: "Composition", value: "Appearance White crystal\nTotal Nutrients wt% 49.0\nMoisture 0.3" },
  ]);
});
