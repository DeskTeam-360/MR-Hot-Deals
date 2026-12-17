/**
 * Owner tools in the merchant app: message customers, deal statistics and the
 * membership report. Staff accounts are refused by every callable here.
 */
import { FieldValue } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { audit } from "./audit";
import { Col } from "./collections";
import { dayKey, db, requireRole, requireUser } from "./common";

const DAILY_MESSAGES = 2;
const MEMBER = ["active", "trialing"];

export const sendStoreMessage = onCall(async (req) => {
  const { uid, storeId } = requireRole(req, "merchant_owner");
  if (!storeId) throw new HttpsError("permission-denied", "Not allowed.");
  const title = String(req.data?.title ?? "").trim();
  const body = String(req.data?.body ?? "").trim();
  if (!title || title.length > 60) throw new HttpsError("invalid-argument", "Write a title of up to 60 characters.");
  if (!body || body.length > 240) throw new HttpsError("invalid-argument", "Write a message of up to 240 characters.");
  // Owners reach their own members only; messages to anyone else come from the platform admin.
  if (req.data?.audience != null && req.data.audience !== "members") throw new HttpsError("permission-denied", "You can only message your members.");

  const store = (await db.collection(Col.stores).doc(storeId).get()).data();
  if (store?.status !== "approved") throw new HttpsError("failed-precondition", "This business is not active.");

  const members = await db.collection(Col.users).where(`storeSubs.${storeId}.status`, "in", MEMBER).get();
  let people: FirebaseFirestore.DocumentSnapshot[] = members.docs;
  people = people.filter((p) => p.exists && !p.data()?.blocked && p.data()?.dealAlerts !== false);
  if (!people.length) throw new HttpsError("failed-precondition", "There is nobody to send this to yet.");

  const quota = db.collection("storeMessageQuota").doc(`${storeId}_${dayKey()}`);
  await db.runTransaction(async (tx) => {
    const sent = ((await tx.get(quota)).data()?.count ?? 0) as number;
    if (sent >= DAILY_MESSAGES) throw new HttpsError("resource-exhausted", `You can send ${DAILY_MESSAGES} messages a day. Try again tomorrow.`);
    tx.set(quota, { storeId, count: sent + 1 });
  });

  const fullTitle = `${store.name}: ${title}`;
  for (let i = 0; i < people.length; i += 400) {
    const batch = db.batch();
    for (const p of people.slice(i, i + 400)) {
      batch.set(db.collection(Col.notifications).doc(), {
        title: fullTitle, body, target: "user", kind: "promo", userId: p.id, storeId,
        areaId: null, couponId: null, imageUrl: null, sentBy: uid, sentAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  }
  const tokens = people.flatMap((p) => (p.data()?.fcmTokens ?? []) as string[]);
  for (let i = 0; i < tokens.length; i += 500) {
    await getMessaging()
      .sendEachForMulticast({ tokens: tokens.slice(i, i + 500), notification: { title: fullTitle, body }, data: { storeId } })
      .catch(console.warn);
  }
  await audit({ actorUid: uid, action: "store_message", collection: "stores", docId: storeId, summary: title });
  return { recipients: people.length };
});

/**
 * Counts one look at a store or deal: at most once per buyer per day in `views`,
 * and once per buyer ever in `visitors` (how many different people).
 */
async function countView(kind: "deal" | "store", id: string, uid: string, stats: Record<string, unknown>) {
  const day = dayKey();
  const log = db.collection(`${kind}Views`);
  const today = log.doc(`${id}_${uid}_${day}`);
  const ever = log.doc(`${id}_${uid}`);
  return db.runTransaction(async (tx) => {
    const [seenToday, seenEver] = await tx.getAll(today, ever);
    if (seenToday.exists) return { counted: false };
    tx.create(today, { userId: uid, day });
    if (!seenEver.exists) tx.create(ever, { userId: uid, firstDay: day });
    tx.set(db.collection(`${kind}Stats`).doc(id), {
      ...stats, views: FieldValue.increment(1), days: { [day]: FieldValue.increment(1) },
      visitors: FieldValue.increment(seenEver.exists ? 0 : 1),
    }, { merge: true });
    return { counted: true };
  });
}

/** Counts a buyer looking at a deal. */
export const trackDealView = onCall(async (req) => {
  const uid = requireUser(req);
  if (req.auth!.token.role) return { counted: false };
  const couponId = String(req.data?.couponId ?? "");
  if (!couponId || couponId.includes("/")) throw new HttpsError("invalid-argument", "couponId is required.");
  const coupon = (await db.collection(Col.coupons).doc(couponId).get()).data();
  if (coupon?.status !== "published") return { counted: false };
  return countView("deal", couponId, uid, { storeId: coupon.storeId });
});

/** Counts a buyer opening a business's page, once per buyer per day. */
export const trackStoreView = onCall(async (req) => {
  const uid = requireUser(req);
  if (req.auth!.token.role) return { counted: false };
  const storeId = String(req.data?.storeId ?? "");
  if (!storeId || storeId.includes("/")) throw new HttpsError("invalid-argument", "storeId is required.");
  if ((await db.collection(Col.stores).doc(storeId).get()).data()?.status !== "approved") return { counted: false };
  return countView("store", storeId, uid, {});
});

export const dealStats = onCall(async (req) => {
  const { storeId } = requireRole(req, "merchant_owner");
  const deals = await db.collection(Col.coupons).where("storeId", "==", storeId).get();
  const count = async (q: FirebaseFirestore.Query) => (await q.count().get()).data().count;

  // Views and redemptions for each of the last 14 days, oldest first.
  const [y, m, d0] = dayKey().split("-").map(Number);
  const trend = Array.from({ length: 14 }, (_, i) => ({
    day: new Date(Date.UTC(y, m - 1, d0 - 13 + i)).toISOString().slice(0, 10), views: 0, storeViews: 0, redeemed: 0,
  }));
  const store = (await db.collection("storeStats").doc(storeId!).get()).data();
  for (const t of trend) t.storeViews = store?.days?.[t.day] ?? 0;
  const [stats, recent] = await Promise.all([
    db.collection("dealStats").where("storeId", "==", storeId).get(),
    db.collection(Col.redemptions).where("storeId", "==", storeId)
      .where("redeemedAt", ">=", new Date(Date.now() - 15 * 86400_000)).orderBy("redeemedAt", "desc").get(),
  ]);
  for (const s of stats.docs) for (const t of trend) t.views += s.data().days?.[t.day] ?? 0;
  for (const r of recent.docs) {
    const t = trend.find((x) => x.day === dayKey(r.data().redeemedAt.toDate()));
    if (t) t.redeemed += 1;
  }
  return {
    trend,
    storeViews: (store?.views ?? 0) as number,
    storeVisitors: (store?.visitors ?? 0) as number,
    deals: await Promise.all(deals.docs.map(async (d) => {
      const [stat, got, bought, redeemed] = await Promise.all([
        db.collection("dealStats").doc(d.id).get(),
        count(db.collection(Col.userCoupons).where("couponId", "==", d.id)),
        count(db.collection(Col.orders).where("couponId", "==", d.id).where("status", "==", "paid")),
        count(db.collection(Col.redemptions).where("couponId", "==", d.id)),
      ]);
      return {
        id: d.id, title: String(d.data().title ?? "Deal"), status: String(d.data().status ?? "draft"),
        views: (stat.data()?.views ?? 0) as number, visitors: (stat.data()?.visitors ?? 0) as number, claimed: Math.max(0, got - bought), bought, redeemed,
      };
    })),
  };
});

export const membershipReport = onCall(async (req) => {
  const { storeId } = requireRole(req, "merchant_owner");
  const [subs, ledger, events] = await Promise.all([
    db.collection(Col.users).where(`storeSubs.${storeId}.status`, "in", [...MEMBER, "past_due"]).get(),
    db.collection(Col.ledger).where("storeId", "==", storeId).where("type", "==", "subscription_credit").get(),
    db.collection("membershipEvents").where("storeId", "==", storeId).get(),
  ]);
  const [y, m] = dayKey().split("-").map(Number);
  const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7))
    .map((month) => ({ month, joined: 0, cancelled: 0, revenue: 0 }));
  const bucket = (t: FirebaseFirestore.Timestamp | undefined) => months.find((b) => t && b.month === dayKey(t.toDate()).slice(0, 7));
  for (const d of ledger.docs) {
    const b = bucket(d.data().createdAt);
    if (b) b.revenue += d.data().amount ?? 0;
  }
  for (const d of events.docs) {
    const b = bucket(d.data().at);
    if (b) b[d.data().type === "joined" ? "joined" : "cancelled"] += 1;
  }
  const mine = subs.docs.map((d) => d.data().storeSubs[storeId!]);
  return {
    active: mine.filter((s) => MEMBER.includes(s.status) && !s.cancelAtPeriodEnd).length,
    endingSoon: mine.filter((s) => MEMBER.includes(s.status) && s.cancelAtPeriodEnd).length,
    paymentFailed: mine.filter((s) => s.status === "past_due").length,
    months,
  };
});
