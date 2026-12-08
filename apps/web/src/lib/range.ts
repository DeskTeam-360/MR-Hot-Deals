import { where, type QueryConstraint, type Timestamp } from "firebase/firestore";

/** Inclusive date range as yyyy-mm-dd strings. Empty string = open end. */
export type Range = { from: string; to: string };

export const ALL_TIME: Range = { from: "", to: "" };

export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return isoDay(d); };

export const lastDays = (n: number): Range => ({ from: daysAgo(n - 1), to: daysAgo(0) });
export const thisMonth = (): Range => { const d = new Date(); return { from: isoDay(new Date(d.getFullYear(), d.getMonth(), 1)), to: isoDay(d) }; };
export const lastMonth = (): Range => {
  const d = new Date();
  return { from: isoDay(new Date(d.getFullYear(), d.getMonth() - 1, 1)), to: isoDay(new Date(d.getFullYear(), d.getMonth(), 0)) };
};

export const startOf = (r: Range) => (r.from ? new Date(`${r.from}T00:00:00`) : null);
export const endOf = (r: Range) => (r.to ? new Date(`${r.to}T23:59:59.999`) : null);

/** Firestore constraints for a timestamp field (use the same field in orderBy). */
export function rangeWhere(field: string, r: Range): QueryConstraint[] {
  const from = startOf(r), to = endOf(r);
  return [...(from ? [where(field, ">=", from)] : []), ...(to ? [where(field, "<=", to)] : [])];
}

/** Client-side check for Timestamp / ISO string / Date values. */
export function inRange(value: Timestamp | Date | string | null | undefined, r: Range): boolean {
  if (!r.from && !r.to) return true;
  if (!value) return false;
  const d = value instanceof Date ? value : typeof value === "string" ? new Date(value) : value.toDate();
  const from = startOf(r), to = endOf(r);
  return (!from || d >= from) && (!to || d <= to);
}
