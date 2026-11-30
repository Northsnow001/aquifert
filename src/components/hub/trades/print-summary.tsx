"use client";

export function PrintSummary() {
  return <button type="button" className="aqt-btn" onClick={() => window.print()}>Print</button>;
}
