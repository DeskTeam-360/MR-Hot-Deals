/**
 * Trashing a deal that people still hold.
 *
 * The deal first goes "retiring": it leaves the catalog and cannot be bought or claimed,
 * but holders can keep using what they have. Once nobody holds a usable copy
 * (used up, expired or refunded), it moves to the trash by itself.
 */
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { Col } from "./collections";
import { db, requireRole } from "./common";

const holders = (couponId: string) =>
  db.collection(Col.userCoupons).where("couponId", "==", couponId).where("status", "==", "active");

/** Same shape as the web's moveToTrash, so Admin > Trash can restore it. */
async function trashDeal(couponId: string, by: string | null) {
  const ref = db.collection(Col.coupons).doc(couponId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    if (!(await tx.get(holders(couponId).limit(1))).empty) return false;
    const data = snap.data()!;
    const store = (await tx.get(db.collection(Col.stores).doc(data.storeId))).data();
    const { retiringAt: _r, retireFrom: _f, ...fields } = data;
    tx.set(db.collection("trash").doc(`${Col.coupons}__${couponId}`), {
      kind: "deal", label: `${data.title} \u00b7 ${store?.name ?? data.storeId}`, path: `${Col.coupons}/${couponId}`,
      data: { ...fields, status: data.retireFrom ?? data.status }, storeId: data.storeId,
      deletedAt: FieldValue.serverTimestamp(), deletedBy: by,
    });
    tx.delete(ref);
    return true;
  });
}

/** Called when a holder's copy stops being usable. */
export async function finishIfRetiring(couponId: string) {
  const c = (await db.collection(Col.coupons).doc(couponId).get()).data();
  if (c?.status === "retiring") await trashDeal(couponId, null);
}

/** Owner (own store) or admin. Returns whether the deal went straight to the trash. */
export const retireDeal = onCall(async (req) => {
  const { uid, role, storeId } = requireRole(req, "admin", "merchant_owner");
  const couponId = String(req.data?.couponId ?? "");
  const ref = db.collection(Col.coupons).doc(couponId);
  const c = (await ref.get()).data();
  if (!c) throw new HttpsError("not-found", "Deal not found.");
  if (role !== "admin" && c.storeId !== storeId) throw new HttpsError("permission-denied", "Not your deal.");
  if (await trashDeal(couponId, uid)) return { trashed: true, holders: 0 };
  const count = (await holders(couponId).count().get()).data().count;
  await ref.update({
    status: "retiring", retiringAt: FieldValue.serverTimestamp(),
    ...(c.status !== "retiring" && { retireFrom: c.status }),
  });
  return { trashed: false, holders: count };
});

/** Daily: expire copies past the deal's end date, then trash retiring deals nobody holds. */
export const finishRetiringDeals = onSchedule({ schedule: "every 24 hours", timeoutSeconds: 300 }, async () => {
  const deals = await db.collection(Col.coupons).where("status", "==", "retiring").get();
  for (const d of deals.docs) {
    const endAt = d.data().endAt as Timestamp | null | undefined;
    if (endAt && endAt.toMillis() < Date.now()) {
      const left = await holders(d.id).get();
      const batch = db.batch();
      left.docs.forEach((u) => batch.update(u.ref, { status: "expired", expiredAt: FieldValue.serverTimestamp() }));
      if (!left.empty) await batch.commit();
    }
    await trashDeal(d.id, null);
  }
});
