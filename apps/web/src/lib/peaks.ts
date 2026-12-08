import type { Timestamp } from "firebase/firestore";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const format = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", weekday: "short", hour: "2-digit", hourCycle: "h23" });

/** Counts events per weekday and per hour of day, in the platform time zone. */
export function peaks(times: (Timestamp | undefined)[]) {
  const days = WEEKDAYS.map((label) => ({ label, value: 0 }));
  const hours = Array.from({ length: 24 }, (_, h) => ({ label: `${String(h).padStart(2, "0")}:00`, value: 0 }));
  for (const t of times) {
    if (!t) continue;
    const parts = Object.fromEntries(format.formatToParts(t.toDate()).map((p) => [p.type, p.value]));
    const day = days.find((d) => d.label === parts.weekday);
    if (day) day.value++;
    if (hours[Number(parts.hour)]) hours[Number(parts.hour)].value++;
  }
  return { days, hours };
}
