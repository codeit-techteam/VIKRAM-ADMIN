/**
 * Convert minutes-from-midnight to HH:MM for `<input type="time">`.
 */
export function minutesToTimeInput(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.floor(minutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Parse HH:MM (or HH:MM:SS) into minutes from midnight.
 */
export function timeInputToMinutes(value: string): number {
  const [hRaw, mRaw] = value.split(":");
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return Math.max(0, Math.min(24 * 60, h * 60 + m));
}

/** ISO weekday 1=Mon … 7=Sun from YYYY-MM-DD (calendar date, not local TZ). */
export function isoWeekdayFromDateKey(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return 0;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const day = utc.getUTCDay(); // 0=Sun … 6=Sat
  return day === 0 ? 7 : day;
}

export function isDeliveryHolidayDate(
  dateKey: string,
  workingWeekdays: number[],
  holidayDates: string[],
): boolean {
  if (holidayDates.includes(dateKey)) return true;
  const weekday = isoWeekdayFromDateKey(dateKey);
  if (!weekday) return false;
  return !workingWeekdays.includes(weekday);
}

export function formatMinutesLabel(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return "—";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

export function todayDateKeyInTimezone(timezone = "Asia/Kolkata"): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fall through
  }
  return new Date().toISOString().slice(0, 10);
}
