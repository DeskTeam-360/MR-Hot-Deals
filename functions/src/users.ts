import { cancelAllSubscriptions } from "./storePlans";
import { STRIPE_SECRET_KEY } from "./stripe";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { audit } from "./audit";
import { Col } from "./collections";
import { auth, db, requireRole } from "./common";
import { FieldValue } from "firebase-admin/firestore";
import { sendMail } from "./mail";

/** Admin: page through Firebase Auth users merged with their Firestore profile. */
export const adminListUsers = onCall(async (req) => {
  requireRole(req, "admin");
  const trashed = req.data?.trashed === true
    ? (await db.collection(Col.users).orderBy("trashedAt").get()).docs.map((d) => ({ uid: d.id }))
    : null;
  const page = req.data?.uid
    ? { users: [await auth.getUser(String(req.data.uid))], pageToken: undefined }
    : trashed
    ? { users: (await Promise.all(trashed.map((t) => auth.getUser(t.uid).catch(() => null)))).filter((u) => u !== null), pageToken: undefined }
    : await auth.listUsers(Math.min(Number(req.data?.pageSize ?? 100), 1000), req.data?.pageToken || undefined);
  const profiles = await Promise.all(page.users.map((u) => db.collection(Col.users).doc(u.uid).get()));
  // Only for a single user: what they are a member of, past ones included.
  const memberships = req.data?.uid
    ? Object.entries((profiles[0]?.data()?.storeSubs ?? {}) as Record<string, any>).map(([storeId, s]) => ({
      storeId, planName: s.planName ?? null, status: String(s.status), cancelAtPeriodEnd: s.cancelAtPeriodEnd === true,
      currentPeriodEnd: s.currentPeriodEnd?.toMillis() ?? null,
    }))
    : undefined;
  const platform = req.data?.uid ? profiles[0]?.data()?.subscription : undefined;
  return {
    memberships,
    platformMembership: platform ? {
      plan: platform.plan ?? null, status: String(platform.status), cancelAtPeriodEnd: platform.cancelAtPeriodEnd === true,
      currentPeriodEnd: platform.currentPeriodEnd?.toMillis() ?? null,
    } : null,
    nextPageToken: page.pageToken ?? null,
    users: page.users.map((u, i) => {
      const p = profiles[i].data() ?? {};
      return {
        uid: u.uid, email: u.email ?? null, displayName: u.displayName ?? p.displayName ?? null, phone: u.phoneNumber ?? null,
        photoURL: u.photoURL ?? null, disabled: u.disabled, trashed: !!p.trashedAt, role: (u.customClaims?.role as string) ?? "user",
        storeId: (u.customClaims?.storeId as string) ?? null, providers: u.providerData.map((x) => x.providerId),
        createdAt: u.metadata.creationTime, lastSignIn: u.metadata.lastSignInTime ?? null,
        isNewUser: p.isNewUser ?? null, areaId: p.areaId ?? null, deviceCount: (p.fcmTokens ?? []).length,
      };
    }),
  };
});

/** Admin: block / unblock a user (disables sign-in and marks the profile). */
export const adminSetUserBlocked = onCall(async (req) => {
  const { uid: actor } = requireRole(req, "admin");
  const uid = String(req.data?.uid ?? "");
  const blocked = req.data?.blocked === true;
  if (uid === actor) throw new HttpsError("failed-precondition", "You cannot block yourself.");
  await auth.updateUser(uid, { disabled: blocked });
  if (blocked) await auth.revokeRefreshTokens(uid);
  await db.collection(Col.users).doc(uid).set({ blocked, blockedReason: req.data?.reason ?? null }, { merge: true });
  await audit({ actorUid: actor, action: blocked ? "block_user" : "unblock_user", collection: "users", docId: uid, summary: req.data?.reason ?? "" });
  return { ok: true };
});

/** Admin: soft delete an account (sign-in off, hidden from the user list) or restore it. */
export const adminTrashUser = onCall(async (req) => {
  const { uid: actor } = requireRole(req, "admin");
  const uid = String(req.data?.uid ?? "");
  const trashed = req.data?.trashed === true;
  if (uid === actor) throw new HttpsError("failed-precondition", "You cannot move yourself to trash.");
  const u = await auth.getUser(uid);
  if (trashed && u.customClaims?.role === "admin") throw new HttpsError("failed-precondition", "Remove their admin access first.");
  const ref = db.collection(Col.users).doc(uid);
  const p = (await ref.get()).data() ?? {};
  if (trashed) {
    // Nobody should keep being charged for an account they can no longer open.
    const subs = [p.subscription, ...Object.values(p.storeSubs ?? {})] as ({ status?: string } | undefined)[];
    if (subs.some((s) => ["active", "trialing", "past_due"].includes(s?.status ?? ""))) {
      throw new HttpsError("failed-precondition", "This person still has a running membership. Cancel it first, or block the account instead.");
    }
    await auth.updateUser(uid, { disabled: true });
    await auth.revokeRefreshTokens(uid);
    await ref.set({ blocked: true, trashedAt: FieldValue.serverTimestamp() }, { merge: true });
  } else {
    await auth.updateUser(uid, { disabled: false });
    await ref.set({ blocked: false, blockedReason: null, trashedAt: FieldValue.delete() }, { merge: true });
  }
  await audit({ actorUid: actor, action: trashed ? "trash_user" : "restore_user", collection: "users", docId: uid, summary: u.email ?? "" });
  return { ok: true };
});

/** Admin: grant or revoke the admin role (merchant roles are managed via stores). */
export const adminSetAdmin = onCall(async (req) => {
  const { uid: actor } = requireRole(req, "admin");
  const uid = String(req.data?.uid ?? "");
  const makeAdmin = req.data?.admin === true;
  if (uid === actor && !makeAdmin) throw new HttpsError("failed-precondition", "You cannot remove your own admin role.");
  const u = await auth.getUser(uid);
  const role = u.customClaims?.role;
  if (makeAdmin && role && role !== "user" && role !== "admin") throw new HttpsError("failed-precondition", "Merchant accounts cannot be admins.");
  await auth.setCustomUserClaims(uid, makeAdmin ? { role: "admin" } : {});
  await audit({ actorUid: actor, action: makeAdmin ? "grant_admin" : "revoke_admin", collection: "users", docId: uid, summary: u.email ?? "" });
  return { ok: true };
});

/**
 * Admin creates an account. With a password the account is ready to use (handy for testers);
 * without one the person sets it via the returned link (also emailed). Existing accounts are never overwritten.
 */
export const adminCreateUser = onCall(async (req) => {
  const { uid: actor } = requireRole(req, "admin");
  const email = String(req.data?.email ?? "").trim().toLowerCase();
  const displayName = String(req.data?.displayName ?? "").trim();
  const type = String(req.data?.type ?? "user");
  const storeId = String(req.data?.storeId ?? "");
  const password = String(req.data?.password ?? "");
  // Email the set-password link unless the admin opted out (default: send).
  const sendEmail = req.data?.sendEmail !== false;
  if (password && password.length < 6) throw new HttpsError("invalid-argument", "Password must be at least 6 characters.");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpsError("invalid-argument", "Enter a valid email.");
  if (!["user", "admin", "merchant_owner", "merchant_staff"].includes(type)) throw new HttpsError("invalid-argument", "Unknown account type.");

  const merchant = type.startsWith("merchant");
  const storeRef = merchant ? db.collection(Col.stores).doc(storeId || "-") : null;
  if (storeRef) {
    const store = (await storeRef.get()).data();
    if (!store) throw new HttpsError("invalid-argument", "Pick a store.");
    if (type === "merchant_owner" && store.ownerUid) throw new HttpsError("already-exists", "This store already has an owner.");
  }
  if (await auth.getUserByEmail(email).catch(() => null)) {
    throw new HttpsError("already-exists", "An account with this email already exists.");
  }

  const user = await auth.createUser({ email, ...(displayName && { displayName }), ...(password && { password }) });
  if (type !== "user") await auth.setCustomUserClaims(user.uid, merchant ? { role: type, storeId } : { role: type });
  if (storeRef) {
    await db.collection(Col.merchantUsers).doc(user.uid).set({
      storeId, role: type === "merchant_owner" ? "owner" : "staff", email, displayName: displayName || null, allowedLocationIds: [],
    });
    if (type === "merchant_owner") await storeRef.update({ ownerUid: user.uid });
  } else if (type === "user") {
    await db.collection(Col.users).doc(user.uid).set({ displayName: displayName || null, email, isNewUser: true }, { merge: true });
  }

  const inviteLink = await auth.generatePasswordResetLink(email);
  if (sendEmail) await sendMail(email, "Your Mr. Hot Deals account", [password ? "An account was created for you. Sign in with the password you were given, or use this link to choose your own." : "An account was created for you. Set your password to start using it."], { label: "Set your password", url: inviteLink });
  await audit({ actorUid: actor, action: "create_user", collection: "users", docId: user.uid, storeId: merchant ? storeId : null, summary: `${email} (${type})${password ? " with password" : ""}` });
  return { uid: user.uid, inviteLink: password ? null : inviteLink, emailed: sendEmail };
});

/**
 * Buyer: delete my own account. Removes the profile (incl. saved deals and device tokens),
 * unused wallet coupons and the sign-in. Orders, redemptions and redeemed coupons stay,
 * because stores and the ledger need them for their records.
 */
export const deleteAccount = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  const uid = req.auth.uid;
  const role = (req.auth.token.role as string | undefined) ?? "user";
  if (role !== "user") throw new HttpsError("failed-precondition", "Staff accounts are removed by an admin.");
  // Nobody should keep being charged for an account that no longer exists.
  await cancelAllSubscriptions((await db.collection(Col.users).doc(uid).get()).data());
  await db.recursiveDelete(db.collection(Col.users).doc(uid));
  const wallet = await db.collection(Col.userCoupons).where("userId", "==", uid).get();
  const unused = wallet.docs.filter((d) => d.data().status !== "redeemed");
  for (let i = 0; i < unused.length; i += 400) {
    const batch = db.batch();
    unused.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  const reviews = await db.collection(Col.feedback).where("userId", "==", uid).get();
  await Promise.all(reviews.docs.map((d) => d.ref.delete()));
  await db.collection(Col.visits).doc(uid).delete();
  const views = await db.collection("dealViews").where("userId", "==", uid).get();
  await Promise.all(views.docs.map((d) => d.ref.delete()));
  const storeViews = await db.collection("storeViews").where("userId", "==", uid).get();
  await Promise.all(storeViews.docs.map((d) => d.ref.delete()));
  await audit({ actorUid: uid, action: "delete_account", collection: "users", docId: uid, summary: "Buyer deleted own account" });
  await auth.deleteUser(uid);
  return { ok: true };
});

/**
 * Admin: a set-password link for an existing account (buyer, merchant or admin).
 * The link is returned so the admin can open it or pass it on; with email=true it is also mailed.
 */
export const adminPasswordResetLink = onCall(async (req) => {
  const { uid: actor } = requireRole(req, "admin");
  const uid = String(req.data?.uid ?? "");
  const user = await auth.getUser(uid).catch(() => null);
  if (!user?.email) throw new HttpsError("failed-precondition", "This account has no email address.");
  const link = await auth.generatePasswordResetLink(user.email);
  if (req.data?.email === true) {
    await sendMail(user.email, "Reset your Mr. Hot Deals password", ["An administrator sent you a link to set a new password."], { label: "Set a new password", url: link });
  }
  await audit({ actorUid: actor, action: "password_reset_link", collection: "users", docId: uid, summary: req.data?.email === true ? "emailed" : "link only" });
  return { link };
});

/**
 * Admin: switch a merchant account between store owner and staff (same store).
 * A store has one owner, so making someone owner needs the current owner moved to staff first.
 */
export const adminSetMerchantRole = onCall(async (req) => {
  const { uid: actor } = requireRole(req, "admin");
  const uid = String(req.data?.uid ?? "");
  const role = String(req.data?.role ?? "");
  if (role !== "merchant_owner" && role !== "merchant_staff") throw new HttpsError("invalid-argument", "Role must be owner or staff.");
  const user = await auth.getUser(uid);
  const storeId = user.customClaims?.storeId as string | undefined;
  if (!storeId || !String(user.customClaims?.role ?? "").startsWith("merchant")) throw new HttpsError("failed-precondition", "This is not a merchant account.");
  const storeRef = db.collection(Col.stores).doc(storeId);
  let previousOwner: string | null = null;
  await db.runTransaction(async (tx) => {
    const store = (await tx.get(storeRef)).data();
    if (!store) throw new HttpsError("not-found", "Store not found.");
    if (role === "merchant_owner") {
      if (store.ownerUid && store.ownerUid !== uid) {
        if (req.data?.replace !== true) throw new HttpsError("failed-precondition", "This store already has an owner.");
        previousOwner = String(store.ownerUid);
        tx.set(db.collection(Col.merchantUsers).doc(previousOwner), { role: "staff" }, { merge: true });
      }
      tx.update(storeRef, { ownerUid: uid });
    } else if (store.ownerUid === uid) {
      tx.update(storeRef, { ownerUid: FieldValue.delete() });
    }
    tx.set(db.collection(Col.merchantUsers).doc(uid), { role: role === "merchant_owner" ? "owner" : "staff" }, { merge: true });
  });
  await auth.setCustomUserClaims(uid, { ...(user.customClaims ?? {}), role, storeId });
  await auth.revokeRefreshTokens(uid); // sign in again to pick up the new role
  if (previousOwner) {
    const prev = await auth.getUser(previousOwner);
    await auth.setCustomUserClaims(previousOwner, { ...(prev.customClaims ?? {}), role: "merchant_staff", storeId });
    await auth.revokeRefreshTokens(previousOwner);
  }
  await audit({ actorUid: actor, action: "set_merchant_role", collection: "users", docId: uid, storeId, summary: `${user.email ?? uid} -> ${role}` });
  return { ok: true };
});

/** Admin: edit an account's name, email and phone. Email changes also update the profile docs. */
export const adminUpdateUser = onCall(async (req) => {
  const { uid: actor } = requireRole(req, "admin");
  const uid = String(req.data?.uid ?? "");
  const before = await auth.getUser(uid);
  const displayName = String(req.data?.displayName ?? "").trim();
  const email = String(req.data?.email ?? "").trim().toLowerCase();
  const phone = String(req.data?.phone ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpsError("invalid-argument", "Enter a valid email.");
  if (phone && !/^\+[1-9]\d{6,14}$/.test(phone)) throw new HttpsError("invalid-argument", "Phone must be in international format, e.g. +17605551234.");
  if (email !== before.email && await auth.getUserByEmail(email).catch(() => null)) {
    throw new HttpsError("already-exists", "Another account already uses this email.");
  }
  await auth.updateUser(uid, { displayName: displayName || null, email, phoneNumber: phone || null });
  const profile = { displayName: displayName || null, email, phone: phone || null };
  await db.collection(Col.users).doc(uid).set(profile, { merge: true });
  const mu = db.collection(Col.merchantUsers).doc(uid);
  if ((await mu.get()).exists) await mu.set({ displayName: displayName || null, email }, { merge: true });
  await audit({ actorUid: actor, action: "update_user", collection: "users", docId: uid, summary: `${before.email ?? ""} -> ${email}` });
  return { ok: true };
});
