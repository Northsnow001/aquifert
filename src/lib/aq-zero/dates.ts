/** Business clocks are stored in UTC and labelled in UK time. */

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export function weekdayName(day: number) {
  return WEEKDAYS[((day % 7) + 7) % 7];
}

export function weekdayNumber(name: string) {
  const index = WEEKDAYS.findIndex((day) => day.toLowerCase() === name.trim().toLowerCase());
  return index >= 0 ? index : 1;
}

/** Monday (UTC date) of an ISO week. */
export function isoWeekMonday(isoYear: number, isoWeek: number) {
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - jan4Day + 1 + (isoWeek - 1) * 7);
  monday.setUTCHours(0, 0, 0, 0);
  return monday;
}

export function isoWeekOf(date: Date) {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return { isoYear: target.getUTCFullYear(), isoWeek: week };
}

function zoneOffsetMs(timeZone: string, utcMs: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  const asUtc = Date.UTC(pick("year"), pick("month") - 1, pick("day"), pick("hour") % 24, pick("minute"), pick("second"));
  return asUtc - utcMs;
}

/** A wall-clock time in a zone, returned as UTC. */
export function zonedUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string) {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const offset = zoneOffsetMs(timeZone, guess);
  const utc = guess - offset;
  const check = zoneOffsetMs(timeZone, utc);
  return new Date(check === offset ? utc : guess - check);
}

export function atClock(day: Date, time: string, timeZone: string) {
  const [hour, minute] = time.split(":").map((part) => Number(part) || 0);
  return zonedUtc(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), hour, minute, timeZone);
}

export function addDays(day: Date, days: number) {
  const next = new Date(day);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/**
 * The price week is the ISO week in which prices go live.
 * Suppliers are asked the previous Thursday and must reply by the previous Friday.
 * Prices stay valid until Friday 17:00 UK of the live week.
 */
export function weekSchedule(isoYear: number, isoWeek: number, input: {
  timeZone: string;
  requestTime: string;
  deadlineTime: string;
  publishTime: string;
  validTime: string;
}) {
  const monday = isoWeekMonday(isoYear, isoWeek);
  const requestDay = addDays(monday, -4);
  const deadlineDay = addDays(monday, -3);
  const validDay = addDays(monday, 4);
  return {
    requestAt: atClock(requestDay, input.requestTime, input.timeZone).toISOString(),
    deadlineAt: atClock(deadlineDay, input.deadlineTime, input.timeZone).toISOString(),
    publishAt: atClock(monday, input.publishTime, input.timeZone).toISOString(),
    validUntil: atClock(validDay, input.validTime, input.timeZone).toISOString(),
  };
}

export function formatWhen(iso: string | null, timeZone = "Europe/London") {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const hour = pick("hour") === "24" ? "00" : pick("hour");
  return `${pick("weekday")} ${pick("day")} ${pick("month")} ${pick("year")}, ${hour}:${pick("minute")}`;
}

/** The ISO week whose Monday publish is still ahead, otherwise next week's. */
export function nextPublishWeek(now: Date, timeZone: string, publishTime: string, deadlineTime: string, requestTime: string, validTime: string) {
  const current = isoWeekOf(now);
  const clocks = { timeZone, requestTime, deadlineTime, publishTime, validTime };
  const schedule = weekSchedule(current.isoYear, current.isoWeek, clocks);
  if (now.getTime() <= new Date(schedule.publishAt).getTime()) return current;
  return isoWeekOf(addDays(isoWeekMonday(current.isoYear, current.isoWeek), 7));
}

export function formatDeadline(iso: string | null, timeZone = "Europe/London") {
  const when = formatWhen(iso, timeZone);
  if (!when) return "";
  return `${when.replace(/ \d{4}/, "")} UK`;
}
