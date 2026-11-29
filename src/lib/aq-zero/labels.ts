export function quoteStatusLabel(status: string) {
  if (status === "firm") return "Accepted";
  if (status === "rejected") return "Rejected";
  if (status === "superseded") return "Superseded";
  if (status === "no_offer") return "No offer";
  return "Needs check";
}

export function weekStatusLabel(status: string) {
  const labels: Record<string, string> = {
    draft: "Draft",
    collecting: "Collecting",
    reviewing: "Reviewing",
    scheduled: "Scheduled",
    published: "Published",
    expired: "Expired",
  };
  return labels[status] ?? status;
}

export function requestStatusLabel(status: string) {
  const labels: Record<string, string> = {
    submitted: "Submitted",
    withdrawn: "Withdrawn",
    sent: "Sent to suppliers",
    offers: "Offers received",
    awarded: "Awarded",
    execution: "In execution",
    shipped: "Shipped",
    completed: "Completed",
    not_filled: "Not filled",
    cancelled: "Cancelled",
  };
  return labels[status] ?? status;
}
