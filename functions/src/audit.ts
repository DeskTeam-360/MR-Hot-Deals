/**
 * Audit log.
 * - Client writes (admin / merchant via the web) are captured by Firestore
 *   triggers that know the signed-in user (auth context).
 * - Server actions (callables) call `audit()` directly with the actor.
 */
import { FieldValue } from "firebase-admin/firestore";
import { onDocumentWrittenWithAuthContext, type FirestoreAuthEvent, type Change, type DocumentSnapshot } from "firebase-functions/v2/firestore";
import { Col } from "./collections";
import { auth, db } from "./common";

type Json = Record<string, unknown>;
const IGNORED = new Set(["updatedAt", "createdAt", "usedCount", "soldCount", "balance"]);

export async function audit(entry: {
  actorUid: string | null; action: string; collection: string; docId: string;
  storeId?: string | null; summary?: string; changes?: Json;
}) {
  await db.collection(Col.auditLogs).add({ ...entry, actorType: "server", at: FieldValue.serverTimestamp() });
}

/** Firestore values -> JSON-safe, compact values for the log. */
function plain(v: unknown): unknown {
  if (v == null || typeof v !== "object") return v;
  if (typeof (v as { toDate?: unknown }).toDate === "function") return (v as { toDate: () => Date }).toDate().toISOString();
  if ("latitude" in (v as Json) && "longitude" in (v as Json)) return `${(v as Json).latitude},${(v as Json).longitude}`;
  if (Array.isArray(v)) return v.map(plain);
  return Object.fromEntries(Object.entries(v as Json).map(([k, x]) => [k, plain(x)]));
}

function diff(before: Json | undefined, after: Json | undefined) {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const changes: Json = {};
  for (const k of keys) {
    if (IGNORED.has(k)) continue;
    const a = JSON.stringify(plain(before?.[k])), b = JSON.stringify(plain(after?.[k]));
    if (a !== b) changes[k] = { from: plain(before?.[k]) ?? null, to: plain(after?.[k]) ?? null };
  }
  return changes;
}

async function logChange(event: FirestoreAuthEvent<Change<DocumentSnapshot> | undefined>, collection: string, storeIdOf: (d: Json | undefined, params: Record<string, string>) => string | null) {
  // Server (Admin SDK) writes are logged explicitly by the callables.
  if (event.authType === "service_account" || event.authType === "system" || !event.data) return;
  const before = event.data.before.data(), after = event.data.after.data();
  const action = !before ? "create" : !after ? "delete" : "update";
  // Bulk adding/removing demo data is not logged; edits to it are.
  if (action !== "update" && event.data.after.id.startsWith("demo-")) return;
  const changes = diff(before, after);
  if (action === "update" && Object.keys(changes).length === 0) return;
  const params = event.params as Record<string, string>;
  // authId may be a uid or something else depending on the writer; keep the raw
  // values and add the email when it resolves to an Auth user.
  const actor = event.authId ? await auth.getUser(event.authId).catch(() => null) : null;
  await db.collection(Col.auditLogs).add({
    actorUid: event.authId ?? null, actorEmail: actor?.email ?? null, authType: event.authType, actorType: "user", action, collection,
    docId: event.data.after.id, path: event.document, storeId: storeIdOf(after ?? before, params),
    summary: String((after ?? before)?.title ?? (after ?? before)?.name ?? (after ?? before)?.address ?? ""),
    changes, at: FieldValue.serverTimestamp(),
  });
}

const watch = (path: string, collection: string, storeIdOf: (d: Json | undefined, p: Record<string, string>) => string | null) =>
  onDocumentWrittenWithAuthContext(path, (e) => logChange(e, collection, storeIdOf));

export const auditStores = watch("stores/{storeId}", "stores", (_d, p) => p.storeId);
export const auditLocations = watch("stores/{storeId}/locations/{locId}", "locations", (_d, p) => p.storeId);
export const auditCoupons = watch("coupons/{id}", "coupons", (d) => (d?.storeId as string) ?? null);
export const auditCampaigns = watch("campaigns/{id}", "campaigns", () => null);
export const auditCategories = watch("categories/{id}", "categories", () => null);
export const auditAreas = watch("areas/{id}", "areas", () => null);
export const auditAppConfig = watch("appConfig/{id}", "appConfig", () => null);
export const auditMerchantUsers = watch("merchantUsers/{uid}", "merchantUsers", (d) => (d?.storeId as string) ?? null);
export const auditApplications = watch("merchantApplications/{id}", "merchantApplications", () => null);
