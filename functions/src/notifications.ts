/**
 * Push notifications (FCM).
 * The mobile app must subscribe to topic "all" and "area_<areaId>", and store
 * device tokens in users/{uid}.fcmTokens (array) for direct messages.
 */
import { FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { audit } from "./audit";
import { Col } from "./collections";
import { db, requireRole } from "./common";

export const sendNotification = onCall(async (req) => {
  const { uid } = requireRole(req, "admin");
  const title = String(req.data?.title ?? "").trim();
  const body = String(req.data?.body ?? "").trim();
  const target = String(req.data?.target ?? "all") as "all" | "area" | "user";
  const kind = req.data?.kind === "promo" ? "promo" : "important";
  if (!title || !body) throw new HttpsError("invalid-argument", "Title and message are required.");

  const data: Record<string, string> = {};
  if (req.data?.couponId) data.couponId = String(req.data.couponId);
  if (req.data?.storeId) data.storeId = String(req.data.storeId);
  const notification = { title, body, ...(req.data?.imageUrl ? { imageUrl: String(req.data.imageUrl) } : {}) };
  const messaging = getMessaging();

  let result: Record<string, unknown>;
  if (target === "user") {
    const userId = String(req.data?.userId ?? "");
    const profile = (await db.collection(Col.users).doc(userId).get()).data();
    const tokens: string[] = profile?.fcmTokens ?? [];
    if (!tokens.length) throw new HttpsError("failed-precondition", "This user has no registered devices.");
    // "important" messages (orders, refunds, account) always go out; promotions respect Deal alerts.
    if (kind === "promo" && profile?.dealAlerts === false) {
      result = { successCount: 0, failureCount: 0, skipped: "deal_alerts_off" };
    } else {
      const r = await messaging.sendEachForMulticast({ tokens, notification, data });
      result = { successCount: r.successCount, failureCount: r.failureCount };
    }
  } else {
    const topic = target === "area" ? `area_${String(req.data?.areaId ?? "")}` : "all";
    if (topic === "area_") throw new HttpsError("invalid-argument", "Pick an area.");
    result = { messageId: await messaging.send({ topic, notification, data }), topic };
  }

  const ref = await db.collection(Col.notifications).add({
    title, body, target, kind, areaId: req.data?.areaId ?? null, userId: req.data?.userId ?? null,
    couponId: req.data?.couponId ?? null, storeId: req.data?.storeId ?? null, imageUrl: req.data?.imageUrl ?? null,
    result, sentBy: uid, sentAt: FieldValue.serverTimestamp(),
  });
  await audit({ actorUid: uid, action: "send_notification", collection: "notifications", docId: ref.id, summary: title });
  return { id: ref.id, ...result };
});
