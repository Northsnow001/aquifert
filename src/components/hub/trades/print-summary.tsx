"use client";

export function PrintSummary() {
  return <button type="button" className="tb-btn" onClick={() => window.print()}>Print</button>;
}
