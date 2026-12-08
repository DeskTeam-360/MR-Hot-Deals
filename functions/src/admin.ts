import { FieldValue } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { Col } from "./collections";
import { auth, db, requireRole } from "./common";

/** Approve a merchant application: create store + owner account. */
export const approveApplication = onCall(async (req) => {
  requireRole(req, "admin");
  const appRef = db.collection(Col.merchantApplications).doc(String(req.data?.applicationId ?? ""));
  const app = (await appRef.get()).data();
  if (!app || app.status !== "submitted") throw new HttpsError("failed-precondition", "Application not pending.");

  const user = await auth.getUserByEmail(app.email).catch(() =>
    auth.createUser({ email: app.email, displayName: app.contactName }));
  const storeRef = db.collection(Col.stores).doc();
  await auth.setCustomUserClaims(user.uid, { role: "merchant_owner", storeId: storeRef.id });

  const batch = db.batch();
  batch.set(storeRef, {
    name: app.businessName, ownerUid: user.uid, phone: app.phone ?? null,
    categoryIds: app.categoryIds ?? [], tags: [], coverImages: [],
    commissionRate: req.data?.commissionRate ?? 0.15, status: "approved", balance: 0,
    createdAt: FieldValue.serverTimestamp(),
  });
  batch.set(db.collection(Col.merchantUsers).doc(user.uid), {
    storeId: storeRef.id, role: "owner", allowedLocationIds: [],
  });
  batch.update(appRef, { status: "approved", storeId: storeRef.id, reviewedAt: FieldValue.serverTimestamp() });
  await batch.commit();

  // Owner sets their own password via this link (send it by email).
  const inviteLink = await auth.generatePasswordResetLink(app.email);
  return { storeId: storeRef.id, inviteLink };
});

/** Owner adds a staff account for the merchant app. */
export const createStaff = onCall(async (req) => {
  const { storeId } = requireRole(req, "merchant_owner");
  const email = String(req.data?.email ?? "");
  const user = await auth.createUser({ email, displayName: req.data?.displayName });
  await auth.setCustomUserClaims(user.uid, { role: "merchant_staff", storeId });
  await db.collection(Col.merchantUsers).doc(user.uid).set({
    storeId, role: "staff", allowedLocationIds: req.data?.allowedLocationIds ?? [],
  });
  return { uid: user.uid, inviteLink: await auth.generatePasswordResetLink(email) };
});

/** Admin approves / rejects a coupon submitted for review. */
export const reviewCoupon = onCall(async (req) => {
  const { uid } = requireRole(req, "admin");
  const approve = req.data?.approve === true;
  const ref = db.collection(Col.coupons).doc(String(req.data?.couponId ?? ""));
  const c = (await ref.get()).data();
  if (!c || c.status !== "pendingReview") throw new HttpsError("failed-precondition", "Not pending review.");
  await ref.update({
    status: approve ? "published" : "rejected",
    rejectReason: approve ? null : String(req.data?.reason ?? ""),
    reviewedBy: uid, reviewedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true };
});
