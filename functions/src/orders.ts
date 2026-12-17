import { finishIfRetiring } from "./retire";
import { FieldValue } from "firebase-admin/firestore";
import { defineSecret } from "firebase-functions/params";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import Stripe from "stripe";
import { audit } from "./audit";
import { Col } from "./collections";
import { db, requireRole } from "./common";

const STRIPE_SECRET_KEY = defineSecret("STRIPE_SECRET_KEY");

/**
 * Full refund of a paid order whose coupon has never been redeemed.
 * Stores are only credited on redemption, so no ledger reversal is needed.
 */
export const adminRefundOrder = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const { uid } = requireRole(req, "admin");
  const orderRef = db.collection(Col.orders).doc(String(req.data?.orderId ?? ""));
  const reason = String(req.data?.reason ?? "");

  // Lock first: mark coupon refunded so it cannot be redeemed mid-refund.
  const { order, couponRefs } = await db.runTransaction(async (tx) => {
    const order = (await tx.get(orderRef)).data();
    if (!order) throw new HttpsError("not-found", "Order not found.");
    if (order.status !== "paid") throw new HttpsError("failed-precondition", `Order is ${order.status}, only paid orders can be refunded.`);
    const wallet = await tx.get(db.collection(Col.userCoupons).where("orderId", "==", orderRef.id));
    if (wallet.docs.some((d) => d.data().redeemedAt || d.data().status === "redeemed")) {
      throw new HttpsError("failed-precondition", "The coupon was already redeemed.");
    }
    wallet.docs.forEach((d) => tx.update(d.ref, { status: "refunded" }));
    tx.update(orderRef, { status: "refunding" });
    return { order, couponRefs: wallet.docs.map((d) => d.ref) };
  });

  try {
    const refund = await new Stripe(STRIPE_SECRET_KEY.value()).refunds.create(
      { payment_intent: order.stripePaymentIntentId },
      { idempotencyKey: `refund_${orderRef.id}` },
    );
    await db.collection(Col.coupons).doc(order.couponId).update({ soldCount: FieldValue.increment(-1) }).catch(() => undefined);
    await finishIfRetiring(order.couponId).catch(() => undefined);
    await orderRef.update({ status: "refunded", refundId: refund.id, refundReason: reason, refundedBy: uid, refundedAt: FieldValue.serverTimestamp() });
  } catch (e) {
    await Promise.all(couponRefs.map((r) => r.update({ status: "active" })));
    await orderRef.update({ status: "paid" });
    throw new HttpsError("aborted", `Stripe refund failed: ${(e as Error).message}`);
  }
  await audit({ actorUid: uid, action: "refund_order", collection: "orders", docId: orderRef.id, storeId: order.storeId, summary: reason });
  return { ok: true };
});
