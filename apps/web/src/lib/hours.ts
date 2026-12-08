/** Opening hours stored on each location: { mon: {open:"10:00", close:"21:00"} | null, ... } */
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];
export type DayHours = { open: string; close: string } | null;
export type OpeningHours = Partial<Record<Day, DayHours>>;

export const DAY_LABEL: Record<Day, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

export const hasHours = (h?: OpeningHours | null) => !!h && DAYS.some((d) => h[d]);

/** Whether the location is open at `now` in the given time zone. Handles closing after midnight. */
export function isOpenNow(h: OpeningHours | undefined | null, timeZone = "America/Los_Angeles", now = new Date()): boolean | null {
  if (!hasHours(h)) return null;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const i = DAYS.indexOf(get("weekday").toLowerCase() as Day);
  const time = `${get("hour")}:${get("minute")}`;
  const today = h![DAYS[i]];
  const yesterday = h![DAYS[(i + 6) % 7]];
  if (yesterday && yesterday.close <= yesterday.open && time < yesterday.close) return true;
  if (!today) return false;
  return today.close <= today.open ? time >= today.open : time >= today.open && time < today.close;
}
