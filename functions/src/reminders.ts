/**
 * Automatic reminders, checked every 6 hours:
 *  - a deal the buyer saved ends within 48 hours
 *  - a coupon in the buyer's wallet ends within 48 hours
 *  - a repeat coupon is available again
 * Each one is written to `notifications` as a personal message (so it shows in the
 * app's notification list) and pushed to the buyer's devices unless they turned
 * Deal alerts off. A fixed document id per reminder makes sure it is sent only once.
 */
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { Col } from "./collections";
import { db } from "./common";

const HOUR = 3_600_000;
const SOON_MS = 48 * HOUR;
const DEFAULT_TZ = "America/Los_Angeles";

type Doc = FirebaseFirestore.DocumentData;
type Reminder = { id: string; userId: string; couponId: string; storeId: string; title: string; body: string };

const day = (d: Date, tz: string) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: tz });

/** Writes the history entry once; returns false if this reminder was already sent. */
async function record(r: Reminder): Promise<boolean> {
  try {
    await db.collection(Col.notifications).doc(r.id).create({
      title: r.title, body: r.body, target: "user", userId: r.userId, couponId: r.couponId, storeId: r.storeId,
      areaId: null, imageUrl: null, kind: "reminder", automatic: true, sentAt: FieldValue.serverTimestamp(),
    });
    return true;
  } catch (e) {
    if ((e as { code?: number }).code === 6) return false; // ALREADY_EXISTS
    throw e;
  }
}

export async function runReminders(now = new Date()) {
  const stores = new Map<string, Doc>();
  const store = async (id: string) => {
    if (!stores.has(id)) stores.set(id, (await db.collection(Col.stores).doc(id).get()).data() ?? {});
    return stores.get(id)!;
  };
  const users = new Map<string, Doc>();
  const user = async (id: string) => {
    if (!users.has(id)) users.set(id, (await db.collection(Col.users).doc(id).get()).data() ?? {});
    return users.get(id)!;
  };
  const reminders: Reminder[] = [];

  // 1 + 2: deals ending soon -> wallet holders first, then people who only saved it.
  const ending = await db.collection(Col.coupons)
    .where("endAt", ">", Timestamp.fromDate(now))
    .where("endAt", "<=", Timestamp.fromMillis(now.getTime() + SOON_MS))
    .limit(300).get();
  for (const c of ending.docs.filter((d) => d.data().status === "published")) {
    const coupon = c.data();
    const s = await store(coupon.storeId);
    const when = day(coupon.endAt.toDate(), s.timeZone ?? DEFAULT_TZ);
    const key = coupon.endAt.toMillis();
    const holders = await db.collection(Col.userCoupons).where("couponId", "==", c.id).where("status", "==", "active").get();
    const holderIds = new Set(holders.docs.map((h) => h.data().userId as string));
    for (const userId of holderIds) {
      reminders.push({
        id: `rem_wallet_${userId}_${c.id}_${key}`, userId, couponId: c.id, storeId: coupon.storeId,
        title: `Use it before it ends: ${coupon.title}`, body: `Your coupon at ${s.name ?? "the store"} ends ${when}.`,
      });
    }
    const savers = await db.collection(Col.users).where("savedDealIds", "array-contains", c.id).get();
    for (const u of savers.docs.filter((d) => !holderIds.has(d.id))) {
      reminders.push({
        id: `rem_saved_${u.id}_${c.id}_${key}`, userId: u.id, couponId: c.id, storeId: coupon.storeId,
        title: `Ending soon: ${coupon.title}`, body: `${s.name ?? "A deal you saved"} ends ${when}. Grab it before it is gone.`,
      });
    }
  }

  // 3: repeat coupons that became available again in the last day.
  const again = await db.collection(Col.userCoupons)
    .where("nextAvailableAt", ">", Timestamp.fromMillis(now.getTime() - 24 * HOUR))
    .where("nextAvailableAt", "<=", Timestamp.fromDate(now))
    .limit(500).get();
  for (const u of again.docs.filter((d) => d.data().status === "active")) {
    const uc = u.data();
    const [coupon, s] = await Promise.all([db.collection(Col.coupons).doc(uc.couponId).get(), store(uc.storeId)]);
    if (coupon.data()?.status !== "published") continue;
    reminders.push({
      id: `rem_again_${uc.userId}_${uc.couponId}_${uc.nextAvailableAt.toMillis()}`, userId: uc.userId, couponId: uc.couponId, storeId: uc.storeId,
      title: `${coupon.data()!.title} is available again`, body: `You can redeem it at ${s.name ?? "the store"} again.`,
    });
  }

  let created = 0, pushed = 0;
  for (const r of reminders) {
    if (!(await record(r))) continue;
    created++;
    const profile = await user(r.userId);
    const tokens: string[] = profile.fcmTokens ?? [];
    if (profile.dealAlerts === false || profile.blocked || !tokens.length) continue;
    const res = await getMessaging().sendEachForMulticast({
      tokens, notification: { title: r.title, body: r.body }, data: { couponId: r.couponId, storeId: r.storeId },
    });
    pushed += res.successCount;
  }
  return { candidates: reminders.length, created, pushed };
}

export const sendReminders = onSchedule({ schedule: "every 6 hours", timeoutSeconds: 300 }, async () => {
  console.log("reminders", await runReminders());
});
