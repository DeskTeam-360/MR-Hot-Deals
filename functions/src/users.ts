import { HttpsError, onCall } from "firebase-functions/v2/https";
import { audit } from "./audit";
import { Col } from "./collections";
import { auth, db, requireRole } from "./common";

/** Admin: page through Firebase Auth users merged with their Firestore profile. */
export const adminListUsers = onCall(async (req) => {
  requireRole(req, "admin");
  const page = req.data?.uid
    ? { users: [await auth.getUser(String(req.data.uid))], pageToken: undefined }
    : await auth.listUsers(Math.min(Number(req.data?.pageSize ?? 100), 1000), req.data?.pageToken || undefined);
  const profiles = await Promise.all(page.users.map((u) => db.collection(Col.users).doc(u.uid).get()));
  return {
    nextPageToken: page.pageToken ?? null,
    users: page.users.map((u, i) => {
      const p = profiles[i].data() ?? {};
      return {
        uid: u.uid, email: u.email ?? null, displayName: u.displayName ?? p.displayName ?? null, phone: u.phoneNumber ?? null,
        photoURL: u.photoURL ?? null, disabled: u.disabled, role: (u.customClaims?.role as string) ?? "user",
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
