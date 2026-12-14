/**
 * Daily activity: who opened the app today. One server-only doc per account,
 * visits/{uid} = { day, kind }, counted once per day into statsDaily.
 */
import { FieldValue } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import { Col } from "./collections";
import { dayKey, db, requireUser } from "./common";

export const trackVisit = onCall(async (req) => {
  const uid = requireUser(req);
  const role = req.auth!.token.role as string | undefined;
  if (role === "admin") return { counted: false };
  const merchant = role === "merchant_owner" || role === "merchant_staff";
  const storeId = merchant ? (req.auth!.token.storeId as string | undefined) : undefined;
  const day = dayKey();
  const ref = db.collection(Col.visits).doc(uid);

  return db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).data()?.day === day) return { counted: false };
    const inc = { day, [merchant ? "activeStaff" : "activeUsers"]: FieldValue.increment(1) };
    tx.set(ref, { day, kind: merchant ? "merchant" : "customer", lastSeenAt: FieldValue.serverTimestamp() });
    tx.set(db.collection(Col.statsDaily).doc(day), inc, { merge: true });
    if (storeId) tx.set(db.collection(Col.stores).doc(storeId).collection(Col.statsDaily).doc(day), { ...inc, storeId }, { merge: true });
    return { counted: true };
  });
});
