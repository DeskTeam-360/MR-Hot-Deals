/**
 * Stripe: funds are collected into the platform account (no Connect).
 * Store balances are credited later, on redemption (see redeem.ts).
 *
 * Secrets: firebase functions:secrets:set STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET
 */
import { FieldValue } from "firebase-admin/firestore";
import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";
import Stripe from "stripe";
import { Col } from "./collections";
import { db, requireUser } from "./common";
import { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, stripe } from "./stripe";
import { creditStoreInvoice, priceForBuyer, requireStorePlan, syncStoreSubscription } from "./storePlans";
import { requireMembership, syncSubscription } from "./subscriptions";

async function loadPublishedCoupon(couponId: string) {
  const coupon = (await db.collection(Col.coupons).doc(couponId).get()).data();
  if (!coupon || coupon.status !== "published") {
    throw new HttpsError("not-found", "Deal not available.");
  }
  // Unpublished or deleted stores sell nothing.
  const store = (await db.collection(Col.stores).doc(coupon.storeId).get()).data();
  if (store?.status !== "approved") throw new HttpsError("not-found", "Deal not available.");
  return coupon;
}

/** Coupons handed out so far (sold or claimed). Older deals only counted redemptions. */
export const soldOf = (c: FirebaseFirestore.DocumentData) => (c.soldCount ?? c.usedCount ?? 0) as number;
const soldOut = (c: FirebaseFirestore.DocumentData) => c.quota != null && soldOf(c) >= c.quota;

/** Puts the coupon in the wallet and counts it against the quota, in the caller's transaction. */
function grantCoupon(tx: FirebaseFirestore.Transaction, walletId: string, coupon: FirebaseFirestore.DocumentData,
  userId: string, couponId: string, orderId: string | null) {
  tx.create(db.collection(Col.userCoupons).doc(walletId), {
    userId, couponId, storeId: coupon.storeId, orderId, status: "active",
    acquiredAt: FieldValue.serverTimestamp(),
  });
  tx.update(db.collection(Col.coupons).doc(couponId), {
    soldCount: coupon.soldCount == null ? soldOf(coupon) + 1 : FieldValue.increment(1),
  });
}

/** Free deals: add straight to the wallet. */
export const claimCoupon = onCall(async (req) => {
  const uid = requireUser(req);
  const couponId = String(req.data?.couponId ?? "");
  if ((await db.collection(Col.users).doc(uid).get()).data()?.blocked) throw new HttpsError("permission-denied", "Account blocked.");
  await requireMembership(uid);
  const coupon = await loadPublishedCoupon(couponId);
  await requireStorePlan(uid, coupon);
  await priceForBuyer(uid, coupon);
  if ((coupon.price ?? 0) > 0) throw new HttpsError("failed-precondition", "This deal must be purchased.");
  if (coupon.endAt && coupon.endAt.toDate() < new Date()) throw new HttpsError("failed-precondition", "This deal has ended.");
  if (coupon.newUserOnly) {
    const redeemed = await db.collection(Col.redemptions).where("userId", "==", uid).limit(1).get();
    if (!redeemed.empty) throw new HttpsError("failed-precondition", "This deal is for new users only.");
  }
  // In one transaction, so a double tap or the last slot can't hand out two coupons.
  await db.runTransaction(async (tx) => {
    const fresh = (await tx.get(db.collection(Col.coupons).doc(couponId))).data();
    if (!fresh) throw new HttpsError("not-found", "Deal not available.");
    const existing = await tx.get(db.collection(Col.userCoupons).where("userId", "==", uid).where("couponId", "==", couponId).limit(1));
    if (!existing.empty) throw new HttpsError("already-exists", "Already in your wallet.");
    if (soldOut(fresh)) throw new HttpsError("failed-precondition", "This deal is sold out.");
    grantCoupon(tx, `free_${couponId}_${uid}`, fresh, uid, couponId, null);
  });
  return { ok: true };
});

/** Paid deals: returns PaymentSheet params for flutter_stripe. */
export const createPaymentIntent = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const couponId = String(req.data?.couponId ?? "");
  await requireMembership(uid);
  const coupon = await loadPublishedCoupon(couponId);
  if (!(coupon.price > 0)) throw new HttpsError("failed-precondition", "This deal is free.");
  if (soldOut(coupon)) throw new HttpsError("failed-precondition", "This deal is sold out.");
  // One copy per customer. With buyAgain they may buy a new copy once theirs is used or expired.
  let mine: FirebaseFirestore.Query = db.collection(Col.userCoupons).where("userId", "==", uid).where("couponId", "==", couponId);
  if (coupon.buyAgain) mine = mine.where("status", "==", "active");
  if (!(await mine.limit(1).get()).empty) throw new HttpsError("already-exists", "You already have this deal.");
  await requireStorePlan(uid, coupon);
  const amount = await priceForBuyer(uid, coupon);

  const s = stripe();
  const userRef = db.collection(Col.users).doc(uid);
  const profile = (await userRef.get()).data();
  const name = (profile?.displayName as string | undefined) || undefined;
  const email = (profile?.email as string | undefined) || undefined;
  let customerId = profile?.stripeCustomerId as string | undefined;
  if (!customerId) {
    customerId = (await s.customers.create({ name, email, metadata: { uid } })).id;
    await userRef.set({ stripeCustomerId: customerId }, { merge: true });
  } else if (name || email) {
    // Keep the Stripe customer in step with the profile (also fills customers created before this).
    await s.customers.update(customerId, { name, email });
  }
  const storeName = (await db.collection(Col.stores).doc(coupon.storeId).get()).data()?.name as string | undefined;

  const orderRef = db.collection(Col.orders).doc();
  const intent = await s.paymentIntents.create({
    amount,
    currency: coupon.currency ?? "usd",
    customer: customerId,
    description: `${coupon.title}${storeName ? ` · ${storeName}` : ""}`,
    receipt_email: email,
    automatic_payment_methods: { enabled: true },
    metadata: { uid, couponId, storeId: coupon.storeId, orderId: orderRef.id },
  }, { idempotencyKey: orderRef.id });

  await orderRef.set({
    userId: uid, couponId, storeId: coupon.storeId, amount,
    currency: coupon.currency ?? "usd", stripePaymentIntentId: intent.id,
    status: "pending", createdAt: FieldValue.serverTimestamp(),
  });
  const ephemeralKey = await s.ephemeralKeys.create({ customer: customerId }, { apiVersion: "2025-08-27.basil" });
  return { clientSecret: intent.client_secret, customerId, ephemeralKey: ephemeralKey.secret, orderId: orderRef.id };
});

export const stripeWebhook = onRequest({ secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET] }, async (req, res) => {
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(
      req.rawBody, req.headers["stripe-signature"] as string, STRIPE_WEBHOOK_SECRET.value());
  } catch (e) {
    res.status(400).send(`Webhook error: ${(e as Error).message}`);
    return;
  }

  if (event.type === "payment_intent.succeeded") {
    const pi = event.data.object;
    const { uid, couponId, orderId } = pi.metadata;
    // Membership invoices also raise this event, without an order; those are handled by invoice.paid.
    if (!orderId) {
      res.json({ received: true });
      return;
    }
    const orderRef = db.collection(Col.orders).doc(orderId);
    // Idempotent: Stripe may deliver the same event more than once. Marking the order paid and
    // handing out the coupon happen together, so a failure leaves both undone and Stripe retries.
    await db.runTransaction(async (tx) => {
      const order = (await tx.get(orderRef)).data();
      if (!order || order.status === "paid") return;
      const couponSnap = await tx.get(db.collection(Col.coupons).doc(couponId));
      // Paid is paid: the coupon is granted even if the deal was removed or filled up meanwhile.
      const coupon = couponSnap.data() ?? { storeId: order.storeId };
      tx.update(orderRef, { status: "paid", paidAt: FieldValue.serverTimestamp() });
      if (couponSnap.exists) grantCoupon(tx, `order_${orderId}`, coupon, uid, couponId, orderId);
      else tx.create(db.collection(Col.userCoupons).doc(`order_${orderId}`), {
        userId: uid, couponId, storeId: order.storeId, orderId, status: "active", acquiredAt: FieldValue.serverTimestamp(),
      });
    });
  } else if (event.type === "customer.subscription.created" || event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const sub = event.data.object;
    await (sub.metadata?.storeId ? syncStoreSubscription(sub) : syncSubscription(sub));
  } else if (event.type === "invoice.paid") {
    await creditStoreInvoice(event.data.object);
  } else if (event.type === "payment_intent.payment_failed") {
    const { orderId } = event.data.object.metadata;
    if (orderId) await db.collection(Col.orders).doc(orderId).update({ status: "failed" });
  }
  res.json({ received: true });
});
