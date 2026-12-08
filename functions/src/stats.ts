/**
 * Daily counters for reports. Buckets (YYYY-MM-DD, platform time zone):
 *   statsDaily/{day}                   platform totals
 *   stores/{storeId}/statsDaily/{day}  per store
 */
import { FieldValue } from "firebase-admin/firestore";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { Col } from "./collections";
import { dayKey, db } from "./common";

async function bump(storeId: string | null, fields: Record<string, number>) {
  const day = dayKey();
  const inc = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, FieldValue.increment(v)]));
  const batch = db.batch();
  batch.set(db.collection(Col.statsDaily).doc(day), { day, ...inc }, { merge: true });
  if (storeId) {
    batch.set(db.collection(Col.stores).doc(storeId).collection(Col.statsDaily).doc(day), { day, storeId, ...inc }, { merge: true });
  }
  await batch.commit();
}

export const statsOnRedemption = onDocumentCreated("redemptions/{id}", async (e) => {
  const r = e.data?.data();
  if (r) await bump(r.storeId, { redemptions: 1, credited: r.amountCredited ?? 0 });
});

export const statsOnClaim = onDocumentCreated("userCoupons/{id}", async (e) => {
  const uc = e.data?.data();
  if (uc) await bump(uc.storeId, uc.orderId ? { purchases: 1 } : { claims: 1 });
});

export const statsOnOrderPaid = onDocumentUpdated("orders/{id}", async (e) => {
  const before = e.data?.before.data(), after = e.data?.after.data();
  if (after?.status === "paid" && before?.status !== "paid") await bump(after.storeId, { orders: 1, revenue: after.amount ?? 0 });
  if (after?.status === "refunded" && before?.status !== "refunded") await bump(after.storeId, { refunds: 1, refunded: after.amount ?? 0 });
});

export const statsOnUser = onDocumentCreated("users/{uid}", async () => bump(null, { newUsers: 1 }));
