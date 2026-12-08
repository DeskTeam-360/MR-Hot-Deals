import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { CallableRequest, HttpsError } from "firebase-functions/v2/https";

initializeApp();
export const db = getFirestore();
export const auth = getAuth();

export type Role = "admin" | "merchant_owner" | "merchant_staff" | "user";

export function requireUser(req: CallableRequest): string {
  if (!req.auth) throw new HttpsError("unauthenticated", "Sign in required.");
  return req.auth.uid;
}

export function requireRole(req: CallableRequest, ...roles: Role[]) {
  const uid = requireUser(req);
  const role = req.auth!.token.role as Role | undefined;
  if (!role || !roles.includes(role)) {
    throw new HttpsError("permission-denied", "Not allowed.");
  }
  return { uid, role, storeId: req.auth!.token.storeId as string | undefined };
}

/** ISO weekday (1=Mon..7=Sun) in the store's timezone. */
export function isoWeekday(date: Date, timeZone: string): number {
  const short = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone }).format(date);
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(short) + 1;
}

/** YYYY-MM-DD in the platform time zone (used as stats bucket id). */
export function dayKey(date = new Date(), timeZone = "America/Los_Angeles"): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
