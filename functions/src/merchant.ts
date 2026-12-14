/**
 * Merchant app actions: owners pause/resume their live deals, and get a push when
 * a deal is redeemed or their submission is reviewed. Device tokens live in
 * users/{uid}.merchantFcmTokens, separate from the buyer app's fcmTokens.
 */
import { FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { audit } from "./audit";
import { Col } from "./collections";
import { db, requireRole } from "./common";

export const setDealPaused = onCall(async (req) => {
  const { uid, storeId } = requireRole(req, "merchant_owner");
  const couponId = String(req.data?.couponId ?? "");
  const paused = req.data?.paused === true;
  if (!couponId) throw new HttpsError("invalid-argument", "couponId is required.");

  const ref = db.collection(Col.coupons).doc(couponId);
  await db.runTransaction(async (tx) => {
    const coupon = (await tx.get(ref)).data();
    if (!coupon || coupon.storeId !== storeId) throw new HttpsError("not-found", "Deal not found.");
    // Only an already-approved deal can move, so this never publishes unreviewed content.
    if (coupon.status !== (paused ? "published" : "paused")) {
      throw new HttpsError("failed-precondition", paused ? "Only a live deal can be paused." : "This deal is not paused.");
    }
    tx.update(ref, { status: paused ? "paused" : "published" });
  });
  await audit({ actorUid: uid, action: paused ? "pause_deal" : "resume_deal", collection: "coupons", docId: couponId, summary: couponId });
  return { status: paused ? "paused" : "published" };
});

export async function pushToOwners(storeId: string, title: string, body: string, skipUid?: string) {
  const owners = await db.collection(Col.merchantUsers).where("storeId", "==", storeId).get();
  for (const owner of owners.docs) {
    if (owner.data().role !== "owner" || owner.id === skipUid) continue;
    const userRef = db.collection(Col.users).doc(owner.id);
    const tokens: string[] = (await userRef.get()).data()?.merchantFcmTokens ?? [];
    if (!tokens.length) continue;
    const res = await getMessaging().sendEachForMulticast({ tokens, notification: { title, body } });
    const dead = tokens.filter((_, i) => res.responses[i].error?.code === "messaging/registration-token-not-registered");
    if (dead.length) await userRef.update({ merchantFcmTokens: FieldValue.arrayRemove(...dead) });
  }
}

export const pushOnRedemption = onDocumentCreated("redemptions/{id}", async (e) => {
  const r = e.data?.data();
  if (!r?.storeId) return;
  const coupon = (await db.collection(Col.coupons).doc(String(r.couponId)).get()).data();
  await pushToOwners(r.storeId, "Deal redeemed", `${coupon?.title ?? "A deal"} was just redeemed.`, r.staffUid);
});

export const pushOnDealReview = onDocumentUpdated("coupons/{id}", async (e) => {
  const before = e.data?.before.data();
  const after = e.data?.after.data();
  if (!after?.storeId || before?.status !== "pendingReview") return;
  if (after.status === "published") await pushToOwners(after.storeId, "Deal approved", `${after.title} is now live.`);
  if (after.status === "rejected") await pushToOwners(after.storeId, "Deal needs changes", `${after.title} was not approved.`);
});
