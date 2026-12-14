/**
 * Store memberships seen from the business side. Buyer profiles are private, so
 * the list is built here and only carries what the business needs.
 */
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { Col } from "./collections";
import { db, requireRole } from "./common";

const LIVE = ["active", "trialing", "past_due"];

export const listStoreMembers = onCall(async (req) => {
  const { role, storeId } = requireRole(req, "merchant_owner", "admin");
  const admin = role === "admin";
  const wanted = admin ? String(req.data?.storeId ?? "") : storeId ?? "";
  if (!admin && !wanted) throw new HttpsError("permission-denied", "Not allowed.");

  // Admins without a store see every store that was ever allowed to sell memberships.
  const stores = wanted
    ? [await db.collection(Col.stores).doc(wanted).get()]
    : (await db.collection(Col.stores).where("plansAllowed", "in", [true, false]).get()).docs;

  const members = [];
  for (const store of stores) {
    const users = await db.collection(Col.users).where(`storeSubs.${store.id}.status`, "in", LIVE).get();
    for (const user of users.docs) {
      const sub = user.data().storeSubs[store.id];
      members.push({
        id: `${store.id}_${user.id}`,
        name: String(user.data().displayName ?? "").trim() || "Customer",
        // Contact details stay with the platform.
        email: admin ? (user.data().email ?? null) : null,
        storeId: store.id,
        storeName: String(store.data()?.name ?? store.id),
        planName: sub.planName ?? null,
        status: String(sub.status),
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd === true,
        currentPeriodEnd: sub.currentPeriodEnd?.toMillis() ?? null,
      });
    }
  }
  return { members };
});
