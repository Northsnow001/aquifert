/** Mail with no Trade ID stays on Email enquiries. Send RFQ files it and asks suppliers. */
export function emailDeskOwnsBuyerMail(requestId: string) {
  return !requestId.trim();
}
