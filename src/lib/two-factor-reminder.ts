const DAY = 24 * 60 * 60 * 1000;

/** True when two-factor authentication is off and the member has not dismissed the reminder in the last 30 days. */
export function twoFactorReminderDue(input: { enabled: boolean; remindedAt?: string }, now = Date.now()) {
  if (input.enabled) return false;
  const at = Date.parse(input.remindedAt ?? "");
  if (!Number.isFinite(at)) return true;
  return now - at >= 30 * DAY;
}
