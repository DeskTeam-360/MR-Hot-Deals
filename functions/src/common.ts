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

/**
 * Who a buyer is. The sign-in account is the source of truth: the profile
 * document may have been created without a name or email, or hold an old name.
 */
export async function buyerIdentity(uid: string, profile: FirebaseFirestore.DocumentData | undefined) {
  const account = await auth.getUser(uid).catch(() => null);
  const name = String(account?.displayName || profile?.displayName || profile?.name || "").trim();
  return { name: name || null, email: (account?.email ?? profile?.email ?? null) as string | null };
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
