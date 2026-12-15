/**
 * Private customer feedback. A buyer rates a visit after redeeming a deal and the
 * store owner can answer. Only that buyer, the store owner and admins can read it;
 * it is never shown to other customers.
 */
import { FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { audit } from "./audit";
import { Col } from "./collections";
import { buyerIdentity, db, requireRole, requireUser } from "./common";
import { pushToOwners } from "./merchant";

const MAX = 1000;

export const submitFeedback = onCall(async (req) => {
  const uid = requireUser(req);
  const userCouponId = String(req.data?.userCouponId ?? "");
  const rating = Number(req.data?.rating);
  const text = String(req.data?.text ?? "").trim();
  if (!userCouponId || userCouponId.includes("/")) throw new HttpsError("invalid-argument", "userCouponId is required.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpsError("invalid-argument", "Choose 1 to 5 stars.");
  if (text.length > MAX) throw new HttpsError("invalid-argument", `Keep it under ${MAX} characters.`);

  const ref = db.collection(Col.feedback).doc(userCouponId);
  const who = await buyerIdentity(uid, (await db.collection(Col.users).doc(uid).get()).data());
  const storeId = await db.runTransaction(async (tx) => {
    const uc = (await tx.get(db.collection(Col.userCoupons).doc(userCouponId))).data();
    if (!uc || uc.userId !== uid) throw new HttpsError("not-found", "Deal not found.");
    if (!uc.lastRedemptionId) throw new HttpsError("failed-precondition", "You can rate a deal after redeeming it.");
    const existing = (await tx.get(ref)).data();
    if (existing?.reply) throw new HttpsError("failed-precondition", "The store already replied to this review.");
    const coupon = (await tx.get(db.collection(Col.coupons).doc(uc.couponId))).data();
    tx.set(ref, {
      userId: uid,
      // First name only: the store does not need more than that.
      userName: who.name?.split(/\s+/)[0] ?? "Customer",
      storeId: uc.storeId, couponId: uc.couponId, couponTitle: coupon?.title ?? "Deal",
      rating, text, createdAt: existing?.createdAt ?? FieldValue.serverTimestamp(),
    });
    return existing ? null : (uc.storeId as string);
  });
  // Only a new review notifies the owner; edits stay quiet.
  if (storeId) await pushToOwners(storeId, "New customer review", `${rating} of 5 stars`).catch(console.warn);
  return { ok: true };
});

export const replyFeedback = onCall(async (req) => {
  const { uid, role, storeId } = requireRole(req, "merchant_owner", "admin");
  const id = String(req.data?.id ?? "");
  const reply = String(req.data?.reply ?? "").trim();
  if (!id || id.includes("/")) throw new HttpsError("invalid-argument", "id is required.");
  if (!reply || reply.length > MAX) throw new HttpsError("invalid-argument", `Write a reply under ${MAX} characters.`);

  const ref = db.collection(Col.feedback).doc(id);
  const before = (await ref.get()).data();
  if (!before || (role !== "admin" && before.storeId !== storeId)) throw new HttpsError("not-found", "Review not found.");
  await ref.update({ reply, repliedAt: FieldValue.serverTimestamp() });
  await audit({ actorUid: uid, action: "reply_review", collection: "feedback", docId: id, summary: before.couponTitle ?? id });

  if (!before.reply) {
    const tokens: string[] = (await db.collection(Col.users).doc(before.userId).get()).data()?.fcmTokens ?? [];
    if (tokens.length) {
      await getMessaging().sendEachForMulticast({
        tokens, notification: { title: "The store replied", body: `About your visit: ${before.couponTitle ?? "your deal"}` },
      }).catch(console.warn);
    }
  }
  return { ok: true };
});
