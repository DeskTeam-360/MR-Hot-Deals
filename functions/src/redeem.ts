/**
 * Redeem flow
 *  1. User app  -> createRedeemToken({userCouponId})  => { token, code, expiresAt }
 *     Shows the token as a QR (rotates every ~60s) plus a 6-digit fallback code.
 *  2. Merchant  -> verifyRedeem({token | code, locationId}) => preview for staff
 *     Runs every rule check, nothing is written to the coupon yet.
 *  3. Merchant  -> confirmRedeem({redeemId, locationId})
 *     Re-checks inside a transaction and records the redemption.
 */
import { finishIfRetiring } from "./retire";
import { randomBytes, randomInt } from "node:crypto";
import { FieldValue, Timestamp, Transaction } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { Col } from "./collections";
import { buyerIdentity, db, isoWeekday, requireRole, requireUser } from "./common";
import { hasStorePlan, liveMembership } from "./storePlans";

const TOKEN_TTL_MS = 60_000;
/** Time the staff has between scanning and pressing Confirm. */
const CONFIRM_GRACE_MS = 5 * 60_000;
const DEFAULT_TZ = "America/Los_Angeles";
const MAX_WRONG_CODES = 10;
const ATTEMPT_WINDOW_MS = 10 * 60_000;

type Doc = FirebaseFirestore.DocumentData;

export const createRedeemToken = onCall(async (req) => {
  const uid = requireUser(req);
  const userCouponId = String(req.data?.userCouponId ?? "");
  const ucSnap = await db.collection(Col.userCoupons).doc(userCouponId).get();
  const uc = ucSnap.data();
  if (!uc || uc.userId !== uid) throw new HttpsError("not-found", "Coupon not found.");
  if (uc.status !== "active") throw new HttpsError("failed-precondition", "Coupon is not active.");
  if (!(await db.collection(Col.coupons).doc(uc.couponId).get()).exists) {
    throw new HttpsError("failed-precondition", "This deal was removed. Ask Mr. Hot Deals about a refund.");
  }
  if ((await db.collection(Col.users).doc(uid).get()).data()?.blocked) throw new HttpsError("permission-denied", "Account blocked.");

  const token = randomBytes(24).toString("base64url");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  await db.collection(Col.redeemTokens).doc(token).set({
    userId: uid,
    userCouponId,
    storeId: uc.storeId,
    code,
    expiresAt: Timestamp.fromMillis(expiresAt),
    status: "issued", // issued -> verified -> used
    createdAt: FieldValue.serverTimestamp(),
  });
  return { token, code, expiresAt };
});

/** All business rules; throws HttpsError on the first violation. */
function checkRules(opts: {
  uc: Doc; coupon: Doc; store: Doc; locationId: string; now: Date;
}) {
  const { uc, coupon, store, locationId, now } = opts;
  const fail = (msg: string) => { throw new HttpsError("failed-precondition", msg); };

  if (uc.status !== "active") fail("Coupon already used or not active.");
  if (!["published", "paused", "retiring", "ended"].includes(coupon.status)) fail("This deal is no longer available.");
  if (store.status !== "approved") fail("Store is not active.");
  if (coupon.startAt && coupon.startAt.toDate() > now) fail("Deal has not started yet.");
  if (coupon.endAt && coupon.endAt.toDate() < now) fail("Deal has expired.");
  // The quota is spent when a coupon is sold or claimed; holders may always redeem theirs.

  const locs: string[] = coupon.locationIds ?? [];
  if (locs.length && !locs.includes(locationId)) fail("Not valid at this location.");

  const days: number[] = coupon.allowedWeekdays ?? [];
  if (days.length && !days.includes(isoWeekday(now, store.timeZone ?? DEFAULT_TZ))) {
    fail("Not valid today.");
  }
  if (uc.nextAvailableAt && uc.nextAvailableAt.toDate() > now) {
    fail(`Available again on ${uc.nextAvailableAt.toDate().toDateString()}.`);
  }
}

async function loadContext(tx: Transaction | null, userCouponId: string) {
  const get = (ref: FirebaseFirestore.DocumentReference) => (tx ? tx.get(ref) : ref.get());
  const ucRef = db.collection(Col.userCoupons).doc(userCouponId);
  const uc = (await get(ucRef)).data();
  if (!uc) throw new HttpsError("not-found", "Coupon not found.");
  const couponRef = db.collection(Col.coupons).doc(uc.couponId);
  const storeRef = db.collection(Col.stores).doc(uc.storeId);
  const [couponSnap, storeSnap] = await Promise.all([get(couponRef), get(storeRef)]);
  // A deal or store moved to trash: say so instead of failing with an internal error.
  if (!couponSnap.exists) throw new HttpsError("failed-precondition", "This deal was removed. Ask Mr. Hot Deals about a refund.");
  if (!storeSnap.exists) throw new HttpsError("failed-precondition", "Store is not active.");
  return { ucRef, uc, couponRef, coupon: couponSnap.data()!, storeRef, store: storeSnap.data()! };
}

async function staffCanUseLocation(uid: string, storeId: string, locationId: string) {
  const m = (await db.collection(Col.merchantUsers).doc(uid).get()).data();
  if (!m || m.storeId !== storeId) return false;
  const allowed: string[] = m.allowedLocationIds ?? [];
  return allowed.length === 0 || allowed.includes(locationId);
}

export const verifyRedeem = onCall(async (req) => {
  const { uid, storeId } = requireRole(req, "merchant_owner", "merchant_staff");
  const locationId = String(req.data?.locationId ?? "");
  if (!storeId || !(await staffCanUseLocation(uid, storeId, locationId))) {
    throw new HttpsError("permission-denied", "Not allowed at this location.");
  }

  // Find the token by QR value, or by 6-digit code within this store.
  let tokenRef: FirebaseFirestore.DocumentReference;
  if (req.data?.token) {
    tokenRef = db.collection(Col.redeemTokens).doc(String(req.data.token));
  } else if (req.data?.code) {
    // Wrong codes are limited per staff account, so codes can't be guessed.
    const tries = db.collection("redeemAttempts").doc(uid);
    const t = (await tries.get()).data();
    const fresh = t && t.since.toMillis() > Date.now() - ATTEMPT_WINDOW_MS;
    if (fresh && t.count >= MAX_WRONG_CODES) {
      throw new HttpsError("resource-exhausted", "Too many wrong codes. Wait 10 minutes or scan the QR instead.");
    }
    const q = await db.collection(Col.redeemTokens)
      .where("storeId", "==", storeId)
      .where("code", "==", String(req.data.code))
      .where("expiresAt", ">", Timestamp.now())
      .limit(1).get();
    if (q.empty) {
      await tries.set(fresh ? { count: FieldValue.increment(1) } : { count: 1, since: Timestamp.now() }, { merge: true });
      throw new HttpsError("not-found", "Invalid or expired code.");
    }
    tokenRef = q.docs[0].ref;
  } else {
    throw new HttpsError("invalid-argument", "token or code required.");
  }

  const t = (await tokenRef.get()).data();
  if (!t || t.status !== "issued") throw new HttpsError("not-found", "Invalid QR code.");
  if (t.expiresAt.toMillis() < Date.now()) throw new HttpsError("deadline-exceeded", "QR expired, ask the customer to refresh.");
  if (t.storeId !== storeId) throw new HttpsError("permission-denied", "This coupon belongs to another store.");

  const ctx = await loadContext(null, t.userCouponId);
  checkRules({ ...ctx, locationId, now: new Date() });
  // A member-only deal claimed earlier stops working when the membership ends.
  const planIds: string[] = ctx.coupon.memberPlanIds ?? [];
  if (planIds.length && !(ctx.coupon.price > 0) && !(await hasStorePlan(t.userId, t.storeId, planIds))) {
    throw new HttpsError("failed-precondition", "The customer's membership is no longer active.");
  }

  await tokenRef.update({
    status: "verified", verifiedBy: uid, locationId,
    verifiedAt: FieldValue.serverTimestamp(),
  });
  const user = (await db.collection(Col.users).doc(t.userId).get()).data();
  return {
    redeemId: tokenRef.id,
    couponTitle: ctx.coupon.title,
    conditions: ctx.coupon.conditions ?? [],
    storeName: ctx.store.name,
    userName: (await buyerIdentity(t.userId, user)).name,
    memberPlan: liveMembership(user, t.storeId),
  };
});

export const confirmRedeem = onCall(async (req) => {
  const { uid, storeId } = requireRole(req, "merchant_owner", "merchant_staff");
  const redeemId = String(req.data?.redeemId ?? "");
  const locationId = String(req.data?.locationId ?? "");
  const tokenRef = db.collection(Col.redeemTokens).doc(redeemId);

  const result = await db.runTransaction(async (tx) => {
    const t = (await tx.get(tokenRef)).data();
    if (!t || t.status !== "verified" || t.verifiedBy !== uid || t.locationId !== locationId || t.storeId !== storeId) {
      throw new HttpsError("failed-precondition", "Scan the QR again.");
    }
    if (t.verifiedAt.toMillis() + CONFIRM_GRACE_MS < Date.now()) {
      throw new HttpsError("deadline-exceeded", "Verification timed out, scan again.");
    }
    const { ucRef, uc, couponRef, coupon, storeRef, store } = await loadContext(tx, t.userCouponId);
    const now = new Date();
    checkRules({ uc, coupon, store, locationId, now });

    // Paid coupons credit the store once (first redemption), net of commission.
    let credit = 0;
    if ((coupon.price ?? 0) > 0 && !uc.creditedAt) {
      // Credit what was actually paid: members may have paid a lower price.
      const order = uc.orderId ? (await tx.get(db.collection(Col.orders).doc(uc.orderId))).data() : undefined;
      credit = Math.round((order?.amount ?? coupon.price) * (1 - (store.commissionRate ?? 0.15)));
    }

    const redemptionRef = db.collection(Col.redemptions).doc();
    tx.set(redemptionRef, {
      userId: t.userId, userCouponId: t.userCouponId, couponId: uc.couponId,
      storeId: uc.storeId, locationId, staffUid: uid, amountCredited: credit,
      redeemedAt: FieldValue.serverTimestamp(),
    });

    const reusable = coupon.cooldownDays != null && !coupon.oneTimeOnly;
    // A reusable deal may cap how many times one customer can use it.
    const uses = (uc.useCount ?? 0) + 1;
    const usedUp = reusable && coupon.maxUses != null && uses >= coupon.maxUses;
    tx.update(ucRef, {
      status: reusable && !usedUp ? "active" : "redeemed",
      useCount: uses,
      redeemedAt: FieldValue.serverTimestamp(),
      lastRedemptionId: redemptionRef.id,
      ...(reusable && {
        nextAvailableAt: Timestamp.fromMillis(now.getTime() + coupon.cooldownDays * 86_400_000),
      }),
      ...(credit > 0 && { creditedAt: FieldValue.serverTimestamp() }),
    });
    tx.update(couponRef, { usedCount: FieldValue.increment(1) });
    if (credit > 0) {
      tx.set(db.collection(Col.ledger).doc(), {
        storeId: uc.storeId, type: "redeem_credit", amount: credit,
        currency: coupon.currency ?? "usd", refId: redemptionRef.id,
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.set(storeRef,
        { balance: FieldValue.increment(credit) }, { merge: true });
    }
    tx.update(tokenRef, { status: "used", usedAt: FieldValue.serverTimestamp() });
    return { redemptionId: redemptionRef.id, couponId: uc.couponId as string };
  });
  await finishIfRetiring(result.couponId).catch(() => undefined);
  return { redemptionId: result.redemptionId };
});
