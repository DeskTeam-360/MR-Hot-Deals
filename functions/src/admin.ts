import { FieldValue } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { Col } from "./collections";
import { auth, db, requireRole } from "./common";

async function getOrCreateUser(email: string, displayName?: string) {
  return auth.getUserByEmail(email).catch(() => auth.createUser({ email, displayName }));
}

async function makeOwner(storeId: string, email: string, displayName?: string) {
  const user = await getOrCreateUser(email, displayName);
  const existing = (await db.collection(Col.merchantUsers).doc(user.uid).get()).data();
  if (existing && existing.storeId !== storeId) throw new HttpsError("already-exists", "This email already belongs to another store.");
  await auth.setCustomUserClaims(user.uid, { role: "merchant_owner", storeId });
  await db.collection(Col.merchantUsers).doc(user.uid).set({
    storeId, role: "owner", email, displayName: displayName ?? null, allowedLocationIds: [],
  });
  await db.collection(Col.stores).doc(storeId).update({ ownerUid: user.uid });
  return { uid: user.uid, inviteLink: await auth.generatePasswordResetLink(email) };
}

/** Approve a merchant application: create store + owner account. */
export const approveApplication = onCall(async (req) => {
  requireRole(req, "admin");
  const appRef = db.collection(Col.merchantApplications).doc(String(req.data?.applicationId ?? ""));
  const app = (await appRef.get()).data();
  if (!app || app.status !== "submitted") throw new HttpsError("failed-precondition", "Application not pending.");

  const storeRef = db.collection(Col.stores).doc();
  await storeRef.set({
    name: app.businessName, ownerUid: "", phone: app.phone ?? null, website: app.website ?? null,
    categoryIds: [], tags: [], coverImages: [], timeZone: "America/Los_Angeles",
    commissionRate: Number(req.data?.commissionRate ?? 0.15), status: "approved", balance: 0,
    createdAt: FieldValue.serverTimestamp(),
  });
  // Seed the first location from the application (admin/owner adds coordinates).
  if (app.address) {
    await storeRef.collection(Col.locations).add({
      storeId: storeRef.id, label: null, address: app.address, city: app.city ?? "", state: app.state ?? "",
      zip: app.zip ?? "", lat: 0, lng: 0, geo: { geohash: "" }, needsCoordinates: true,
    });
  }
  const { inviteLink } = await makeOwner(storeRef.id, app.email, app.contactName);
  await appRef.update({ status: "approved", storeId: storeRef.id, reviewedAt: FieldValue.serverTimestamp() });
  return { storeId: storeRef.id, inviteLink };
});

/** Admin assigns an owner to a store created manually. */
export const createOwner = onCall(async (req) => {
  requireRole(req, "admin");
  const storeId = String(req.data?.storeId ?? "");
  const store = (await db.collection(Col.stores).doc(storeId).get()).data();
  if (!store) throw new HttpsError("not-found", "Store not found.");
  if (store.ownerUid) throw new HttpsError("already-exists", "Store already has an owner.");
  return makeOwner(storeId, String(req.data?.email ?? ""), req.data?.displayName);
});

/** Owner adds a staff account for the merchant app. */
export const createStaff = onCall(async (req) => {
  const { storeId } = requireRole(req, "merchant_owner");
  const email = String(req.data?.email ?? "");
  const displayName = req.data?.displayName ? String(req.data.displayName) : undefined;
  const user = await getOrCreateUser(email, displayName);
  if ((await db.collection(Col.merchantUsers).doc(user.uid).get()).exists) {
    throw new HttpsError("already-exists", "This email is already a merchant account.");
  }
  await auth.setCustomUserClaims(user.uid, { role: "merchant_staff", storeId });
  await db.collection(Col.merchantUsers).doc(user.uid).set({
    storeId, role: "staff", email, displayName: displayName ?? null,
    allowedLocationIds: req.data?.allowedLocationIds ?? [],
  });
  return { uid: user.uid, inviteLink: await auth.generatePasswordResetLink(email) };
});

/**
 * Admin approves / rejects a coupon in review. Handles both new coupons
 * (status pendingReview) and edits to live coupons (pendingChanges).
 */
export const reviewCoupon = onCall(async (req) => {
  const { uid } = requireRole(req, "admin");
  const approve = req.data?.approve === true;
  const reason = req.data?.reason ? String(req.data.reason) : null;
  const ref = db.collection(Col.coupons).doc(String(req.data?.couponId ?? ""));
  const c = (await ref.get()).data();
  if (!c) throw new HttpsError("not-found", "Coupon not found.");
  const meta = { reviewedBy: uid, reviewedAt: FieldValue.serverTimestamp() };

  if (c.hasPendingChanges) {
    await ref.update(approve
      ? { ...c.pendingChanges, pendingChanges: null, hasPendingChanges: false, rejectReason: null, ...meta }
      : { pendingChanges: null, hasPendingChanges: false, rejectReason: reason, ...meta });
  } else if (c.status === "pendingReview") {
    await ref.update({ status: approve ? "published" : "rejected", rejectReason: approve ? null : reason, ...meta });
  } else {
    throw new HttpsError("failed-precondition", "Nothing to review.");
  }
  return { ok: true };
});

/** Admin records a manual payout: ledger debit + balance decrement. */
export const recordPayout = onCall(async (req) => {
  const { uid } = requireRole(req, "admin");
  const storeId = String(req.data?.storeId ?? "");
  const amount = Math.round(Number(req.data?.amount ?? 0));
  if (!(amount > 0)) throw new HttpsError("invalid-argument", "Amount must be positive.");
  const storeRef = db.collection(Col.stores).doc(storeId);

  return db.runTransaction(async (tx) => {
    const store = (await tx.get(storeRef)).data();
    if (!store) throw new HttpsError("not-found", "Store not found.");
    if (amount > (store.balance ?? 0)) throw new HttpsError("failed-precondition", "Amount exceeds balance.");
    const payoutRef = db.collection(Col.payouts).doc();
    tx.set(payoutRef, {
      storeId, amount, period: req.data?.period || null, reference: req.data?.reference || null,
      status: "paid", createdBy: uid, createdAt: FieldValue.serverTimestamp(),
    });
    tx.set(db.collection(Col.ledger).doc(), {
      storeId, type: "payout", amount: -amount, refId: payoutRef.id, createdAt: FieldValue.serverTimestamp(),
    });
    tx.update(storeRef, { balance: FieldValue.increment(-amount) });
    return { payoutId: payoutRef.id };
  });
});
