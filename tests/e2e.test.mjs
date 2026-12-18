/**
 * End-to-end tests against the Firebase emulators (never touches production).
 * Run from tests/:  npm test
 */
import assert from "node:assert/strict";
import { test, before } from "node:test";
import { initializeApp as adminInit } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminDb } from "firebase-admin/firestore";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  addDoc, collection, collectionGroup, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore,
  query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
} from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";

const PROJECT = "demo-mrhotdeals";
const PASSWORD = "emulator-only-pass";

adminInit({ projectId: PROJECT });
const aAuth = adminAuth();
const aDb = adminDb();

/** A signed-in client (or anonymous visitor when email is null). */
async function client(name, email) {
  const app = initializeApp({ projectId: PROJECT, apiKey: "demo-key", authDomain: `${PROJECT}.firebaseapp.com` }, name);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  const fns = getFunctions(app);
  connectFunctionsEmulator(fns, "127.0.0.1", 5001);
  if (email) await signInWithEmailAndPassword(auth, email, PASSWORD);
  return { auth, db, call: async (fn, data) => (await httpsCallable(fns, fn)(data)).data };
}

async function makeUser(uid, claims) {
  await aAuth.createUser({ uid, email: `${uid}@example.test`, password: PASSWORD, displayName: uid });
  if (claims) await aAuth.setCustomUserClaims(uid, claims);
}

const denied = (p) => assert.rejects(p, (e) => /permission|PERMISSION/.test(`${e.code} ${e.message}`));
const failsWith = (p, re) => assert.rejects(p, (e) => re.test(e.message));
async function eventually(fn, ms = 60000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error("timed out waiting for trigger");
    await new Promise((r) => setTimeout(r, 500));
  }
}

let admin, owner, staff, shopper, other, guest;

before(async () => {
  await makeUser("admin1", { role: "admin" });
  await makeUser("owner1", { role: "merchant_owner", storeId: "s1" });
  await makeUser("staff1", { role: "merchant_staff", storeId: "s1" });
  await makeUser("shopper1");
  await makeUser("other1", { role: "merchant_owner", storeId: "s2" });
  await aDb.doc("stores/s1").set({ name: "Joe Sushi", status: "approved", canPublish: false, commissionRate: 0.2, balance: 0, ownerUid: "owner1" });
  await aDb.doc("stores/s2").set({ name: "Other", status: "approved", canPublish: true, balance: 0, ownerUid: "other1" });
  await aDb.doc("stores/s1/locations/l1").set({ storeId: "s1", address: "1 Main", lat: 33.7, lng: -116.2 });
  await aDb.doc("merchantUsers/owner1").set({ storeId: "s1", role: "owner", email: "owner1@example.test", allowedLocationIds: [] });
  await aDb.doc("merchantUsers/staff1").set({ storeId: "s1", role: "staff", email: "staff1@example.test", allowedLocationIds: ["l1"] });
  await aDb.doc("merchantUsers/other1").set({ storeId: "s2", role: "owner", email: "other1@example.test", allowedLocationIds: [] });
  [admin, owner, staff, shopper, other] = await Promise.all(
    ["admin1", "owner1", "staff1", "shopper1", "other1"].map((u) => client(u, `${u}@example.test`)));
  guest = await client("guest", null);
});

const baseCoupon = {
  storeId: "s1", title: "Free Kids Meal", price: 1000, currency: "usd", usedCount: 0,
  conditions: ["Dine in"], allowedWeekdays: [], locationIds: [], cooldownDays: null,
};

test("rules: public can read catalog but not private data", async () => {
  assert.ok((await getDoc(doc(guest.db, "stores/s1"))).exists());
  assert.equal((await getDocs(collectionGroup(guest.db, "locations"))).size, 1);
  await denied(getDocs(collection(guest.db, "auditLogs")));
  await denied(getDocs(collection(shopper.db, "orders")));
  await denied(setDoc(doc(shopper.db, "areas/x"), { name: "x" }));
  await denied(setDoc(doc(shopper.db, "mail/x"), { to: ["a@b.c"] }));
});

test("rules: public application is accepted and queues a confirmation email", async () => {
  await addDoc(collection(guest.db, "merchantApplications"), {
    businessName: "New Cafe", contactName: "Sam", email: "sam@example.test", status: "submitted", createdAt: serverTimestamp(),
  });
  await denied(addDoc(collection(guest.db, "merchantApplications"), { businessName: "x", email: "x@y.z", status: "approved" }));
  await denied(addDoc(collection(guest.db, "merchantApplications"), { businessName: "x", email: "x@y.z", status: "submitted", junk: 1 }));
  await eventually(async () => (await aDb.collection("mail").where("to", "array-contains", "sam@example.test").get()).size === 1);
});

test("rules: owner cannot grant itself publishing, balance or admin-only fields", async () => {
  await updateDoc(doc(owner.db, "stores/s1"), { phone: "123" });
  await denied(updateDoc(doc(owner.db, "stores/s1"), { canPublish: true }));
  await denied(updateDoc(doc(owner.db, "stores/s1"), { balance: 999999 }));
  await denied(updateDoc(doc(owner.db, "stores/s1"), { commissionRate: 0 }));
  await denied(updateDoc(doc(other.db, "stores/s1"), { phone: "hacked" }));
  await denied(setDoc(doc(shopper.db, "users/shopper1"), { blocked: false }));
});

test("review: merchant submits, publish gate blocks, then approval + history", async () => {
  await denied(setDoc(doc(owner.db, "coupons/cheat"), { ...baseCoupon, status: "published" }));
  await setDoc(doc(owner.db, "coupons/c1"), { ...baseCoupon, status: "pendingReview" });
  await failsWith(admin.call("reviewCoupon", { couponId: "c1", approve: true }), /not allowed to publish/i);
  await updateDoc(doc(admin.db, "stores/s1"), { canPublish: true });
  await admin.call("reviewCoupon", { couponId: "c1", approve: true });
  assert.equal((await getDoc(doc(guest.db, "coupons/c1"))).data().status, "published");
  assert.equal((await getDocs(collection(owner.db, "coupons/c1/reviews"))).size, 1);
  await denied(getDocs(collection(other.db, "coupons/c1/reviews")));
  await denied(updateDoc(doc(owner.db, "coupons/c1"), { price: 1 }));

  // Edit to a live deal goes through pendingChanges.
  await updateDoc(doc(owner.db, "coupons/c1"), { pendingChanges: { title: "Free Kids Meal+" }, hasPendingChanges: true });
  assert.equal((await getDoc(doc(guest.db, "coupons/c1"))).data().title, "Free Kids Meal");
  await admin.call("reviewCoupon", { couponId: "c1", approve: true });
  assert.equal((await getDoc(doc(guest.db, "coupons/c1"))).data().title, "Free Kids Meal+");
});

test("redeem: QR token -> verify -> confirm credits the store once", async () => {
  await aDb.doc("userCoupons/uc1").set({ userId: "shopper1", couponId: "c1", storeId: "s1", orderId: "o1", status: "active" });
  await failsWith(other.call("createRedeemToken", { userCouponId: "uc1" }), /not found/i);
  const { token, code } = await shopper.call("createRedeemToken", { userCouponId: "uc1" });
  assert.match(code, /^\d{6}$/);
  await failsWith(other.call("verifyRedeem", { token, locationId: "l1" }), /another store|not allowed/i);
  await failsWith(shopper.call("verifyRedeem", { token, locationId: "l1" }), /not allowed/i);
  const preview = await staff.call("verifyRedeem", { token, locationId: "l1" });
  assert.equal(preview.couponTitle, "Free Kids Meal+");
  await staff.call("confirmRedeem", { redeemId: preview.redeemId, locationId: "l1" });
  await failsWith(staff.call("confirmRedeem", { redeemId: preview.redeemId, locationId: "l1" }), /scan the qr again/i);
  assert.equal((await aDb.doc("stores/s1").get()).data().balance, 800); // 1000 - 20%
  assert.equal((await aDb.doc("userCoupons/uc1").get()).data().status, "redeemed");
  await failsWith(shopper.call("createRedeemToken", { userCouponId: "uc1" }), /not active/i);
});

test("redeem: 6-digit code works and cooldown deals cannot be reused early", async () => {
  await aDb.doc("coupons/c2").set({ ...baseCoupon, price: 0, cooldownDays: 7, status: "published" });
  await aDb.doc("userCoupons/uc2").set({ userId: "shopper1", couponId: "c2", storeId: "s1", orderId: null, status: "active" });
  const first = await shopper.call("createRedeemToken", { userCouponId: "uc2" });
  const p = await staff.call("verifyRedeem", { code: first.code, locationId: "l1" });
  await staff.call("confirmRedeem", { redeemId: p.redeemId, locationId: "l1" });
  const again = await shopper.call("createRedeemToken", { userCouponId: "uc2" });
  await failsWith(staff.call("verifyRedeem", { token: again.token, locationId: "l1" }), /available again/i);
});

test("stats and audit triggers record activity", async () => {
  const stats = await eventually(async () => {
    const s = await getDocs(collection(owner.db, "stores/s1/statsDaily"));
    const d = s.docs[0]?.data();
    return d?.redemptions >= 2 && d;
  });
  assert.equal(stats.credited, 800);
  await denied(getDocs(collection(other.db, "stores/s1/statsDaily")));

  const logs = await eventually(async () => {
    const q = await getDocs(query(collection(admin.db, "auditLogs"), where("collection", "==", "stores")));
    return q.docs.map((d) => d.data()).find((l) => l.actorType === "user" && l.changes?.phone);
  });
  assert.ok(logs.actorUid, "audit entry has an actor");
});

test("payout: cannot exceed balance, writes ledger", async () => {
  await failsWith(admin.call("recordPayout", { storeId: "s1", amount: 900 }), /exceeds/i);
  await denied(owner.call("recordPayout", { storeId: "s1", amount: 100 }));
  await admin.call("recordPayout", { storeId: "s1", amount: 300, reference: "T1" });
  assert.equal((await aDb.doc("stores/s1").get()).data().balance, 500);
  assert.equal((await getDocs(query(collection(owner.db, "ledger"), where("storeId", "==", "s1")))).size, 2);
});

test("refund: redeemed coupons are refused", async () => {
  await aDb.doc("orders/o1").set({ userId: "shopper1", couponId: "c1", storeId: "s1", amount: 1000, status: "paid" });
  await failsWith(admin.call("adminRefundOrder", { orderId: "o1" }), /already redeemed/i);
  assert.equal((await aDb.doc("orders/o1").get()).data().status, "paid");
});

test("claim: free deal once; sold-out and new-user rules enforced", async () => {
  await aDb.doc("coupons/free").set({ ...baseCoupon, price: 0, status: "published" });
  await aDb.doc("coupons/soldout").set({ ...baseCoupon, price: 0, status: "published", quota: 1, usedCount: 1 });
  await aDb.doc("coupons/newbie").set({ ...baseCoupon, price: 0, status: "published", newUserOnly: true });
  await shopper.call("claimCoupon", { couponId: "free" });
  await failsWith(shopper.call("claimCoupon", { couponId: "free" }), /already/i);
  await failsWith(shopper.call("claimCoupon", { couponId: "soldout" }), /sold out/i);
  await failsWith(shopper.call("claimCoupon", { couponId: "newbie" }), /new users/i);
});

test("users: list, block and admin role management are admin-only", async () => {
  await denied(owner.call("adminListUsers", {}));
  const { users } = await admin.call("adminListUsers", {});
  assert.ok(users.length >= 5);
  await failsWith(admin.call("adminSetUserBlocked", { uid: "admin1", blocked: true }), /yourself/i);
  await failsWith(admin.call("adminSetAdmin", { uid: "owner1", admin: true }), /merchant/i);
  await admin.call("adminSetUserBlocked", { uid: "shopper1", blocked: true, reason: "test" });
  assert.equal((await aAuth.getUser("shopper1")).disabled, true);
});

test("merchant onboarding: approve application creates store, owner and invite email", async () => {
  const app = (await aDb.collection("merchantApplications").where("email", "==", "sam@example.test").get()).docs[0];
  const r = await admin.call("approveApplication", { applicationId: app.id, commissionRate: 0.1 });
  const store = (await aDb.doc(`stores/${r.storeId}`).get()).data();
  assert.equal(store.canPublish, false);
  assert.equal((await aAuth.getUserByEmail("sam@example.test")).customClaims.role, "merchant_owner");
  await eventually(async () => (await aDb.collection("mail").where("to", "array-contains", "sam@example.test").get()).size === 2);
});

test("users: admin creates accounts; others cannot; no overwrite", async () => {
  await denied(owner.call("adminCreateUser", { email: "x@example.test", type: "admin" }));
  const r = await admin.call("adminCreateUser", { email: "newstaff@example.test", displayName: "New", type: "merchant_staff", storeId: "s1" });
  assert.ok(r.inviteLink);
  assert.deepEqual((await aAuth.getUser(r.uid)).customClaims, { role: "merchant_staff", storeId: "s1" });
  assert.equal((await aDb.doc(`merchantUsers/${r.uid}`).get()).data().role, "staff");
  await failsWith(admin.call("adminCreateUser", { email: "newstaff@example.test", type: "admin" }), /already exists/i);
  await failsWith(admin.call("adminCreateUser", { email: "o2@example.test", type: "merchant_owner", storeId: "s1" }), /already has an owner/i);
});

test("admin view of a merchant: may manage staff locations, may not redeem", async () => {
  await updateDoc(doc(admin.db, "merchantUsers/staff1"), { allowedLocationIds: ["l1"] });
  await denied(updateDoc(doc(admin.db, "merchantUsers/staff1"), { storeId: "s2" }));
  await denied(admin.call("verifyRedeem", { token: "x", locationId: "l1" }));
});

test("feedback: private review after redeeming, owner replies", async () => {
  await aDb.doc("userCoupons/fb1").set({ userId: "shopper1", storeId: "s1", couponId: "c-fb", status: "redeemed", lastRedemptionId: "r-fb" });
  await aDb.doc("userCoupons/fb2").set({ userId: "shopper1", storeId: "s1", couponId: "c-fb", status: "active" });
  const review = { userCouponId: "fb1", rating: 4, text: "Nice" };

  await failsWith(shopper.call("submitFeedback", { ...review, userCouponId: "fb2" }), /after redeeming/);
  await failsWith(shopper.call("submitFeedback", { ...review, rating: 6 }), /1 to 5/);
  await failsWith(other.call("submitFeedback", review), /not found/i);
  await shopper.call("submitFeedback", review);
  await shopper.call("submitFeedback", { ...review, rating: 5 });

  const path = "feedback/fb1";
  assert.equal((await getDoc(doc(shopper.db, path))).data().rating, 5);
  assert.ok((await getDoc(doc(owner.db, path))).exists());
  assert.ok((await getDoc(doc(admin.db, path))).exists());
  await denied(getDoc(doc(guest.db, path)));
  await denied(getDoc(doc(staff.db, path)));
  await denied(getDoc(doc(other.db, path)));
  await denied(updateDoc(doc(shopper.db, path), { rating: 1 }));
  await denied(updateDoc(doc(owner.db, path), { reply: "x" }));

  await failsWith(other.call("replyFeedback", { id: "fb1", reply: "hi" }), /not found/i);
  await failsWith(staff.call("replyFeedback", { id: "fb1", reply: "hi" }), /not allowed/i);
  await owner.call("replyFeedback", { id: "fb1", reply: "Thank you" });
  assert.equal((await getDoc(doc(shopper.db, path))).data().reply, "Thank you");
  await failsWith(shopper.call("submitFeedback", review), /already replied/);

  const mine = await getDocs(query(collection(shopper.db, "feedback"), where("userId", "==", "shopper1")));
  assert.equal(mine.size, 1);
});

test("members: owner sees own members, admin sees all, others none", async () => {
  await aDb.doc("stores/s1").update({ plansAllowed: true });
  await aDb.doc("users/shopper1").set({ displayName: "Shop Per", email: "shopper1@example.test",
    storeSubs: { s1: { id: "sub_1", status: "active", planId: "silver", planName: "Silver" } } }, { merge: true });

  const mine = (await owner.call("listStoreMembers", {})).members;
  assert.equal(mine.length, 1);
  assert.equal(mine[0].planName, "Silver");
  assert.equal(mine[0].email, null);
  assert.equal((await admin.call("listStoreMembers", {})).members[0].email, "shopper1@example.test");
  // A profile without name or email still resolves to the account.
  await aDb.doc("users/shopper1").update({ displayName: null, email: null });
  const bare = (await admin.call("listStoreMembers", {})).members[0];
  assert.equal(bare.name, "shopper1");
  assert.equal(bare.email, "shopper1@example.test");
  assert.equal(bare.userId, "shopper1");
  const detail = await admin.call("adminListUsers", { uid: "shopper1" });
  assert.deepEqual(detail.memberships.map((m) => [m.storeId, m.planName, m.status]), [["s1", "Silver", "active"]]);
  assert.equal((await other.call("listStoreMembers", { storeId: "s1" })).members.length, 0);
  await failsWith(staff.call("listStoreMembers", {}), /not allowed/i);
});

test("audience: non-member deals refuse members; credit follows the amount paid", async () => {
  await aDb.doc("users/shopper1").set({ blocked: false }, { merge: true }); // an earlier test blocks this buyer
  await aDb.doc("coupons/nm").set({ ...baseCoupon, price: 0, status: "published", nonMembersOnly: true });
  await failsWith(shopper.call("claimCoupon", { couponId: "nm" }), /not members/);

  await aDb.doc("coupons/mp").set({ ...baseCoupon, status: "published", memberPrice: 600 });
  await aDb.doc("orders/omp").set({ userId: "shopper1", couponId: "mp", storeId: "s1", amount: 600, status: "paid" });
  await aDb.doc("userCoupons/ump").set({ userId: "shopper1", couponId: "mp", storeId: "s1", orderId: "omp", status: "active" });
  const { token } = await shopper.call("createRedeemToken", { userCouponId: "ump" });
  const preview = await staff.call("verifyRedeem", { token, locationId: "l1" });
  assert.equal(preview.memberPlan, "Silver");
  const { redemptionId } = await staff.call("confirmRedeem", { redeemId: preview.redeemId, locationId: "l1" });
  assert.equal((await aDb.doc(`redemptions/${redemptionId}`).get()).data().amountCredited, 480); // 600 less 20%
});

test("visits: counted once a day, by kind; admin only reads them", async () => {
  await aDb.doc("users/shopper1").set({ blocked: false }, { merge: true });
  assert.equal((await shopper.call("trackVisit", {})).counted, true);
  assert.equal((await shopper.call("trackVisit", {})).counted, false);
  assert.equal((await staff.call("trackVisit", {})).counted, true);
  assert.equal((await admin.call("trackVisit", {})).counted, false);
  await failsWith(guest.call("trackVisit", {}), /sign in/i);
  assert.equal((await getDoc(doc(admin.db, "visits/shopper1"))).data().kind, "customer");
  await denied(getDoc(doc(shopper.db, "visits/shopper1")));
});

test("owner tools: messages, deal stats and membership report are owner-only", async () => {
  await aDb.doc("users/shopper1").set({ blocked: false, dealAlerts: true }, { merge: true });
  const msg = { title: "Happy hour", body: "Come by at 5", audience: "members" };
  await denied(staff.call("sendStoreMessage", msg));
  await denied(staff.call("dealStats", {}));
  await denied(staff.call("membershipReport", {}));
  await denied(staff.call("saveStorePlans", { plans: [] }));
  await failsWith(other.call("sendStoreMessage", msg), /nobody to send/);

  assert.equal((await owner.call("sendStoreMessage", msg)).recipients, 1);
  const inbox = await getDocs(query(collection(shopper.db, "notifications"), where("userId", "==", "shopper1")));
  assert.ok(inbox.docs.some((d) => d.data().title === "Joe Sushi: Happy hour"));
  await failsWith(owner.call("sendStoreMessage", { ...msg, audience: "nonMembers" }), /only message your members/);
  await owner.call("sendStoreMessage", msg);
  await failsWith(owner.call("sendStoreMessage", msg), /messages a day/);

  await aDb.doc("coupons/seen").set({ ...baseCoupon, status: "published" });
  assert.equal((await shopper.call("trackDealView", { couponId: "seen" })).counted, true);
  assert.equal((await shopper.call("trackDealView", { couponId: "seen" })).counted, false);
  assert.equal((await owner.call("trackDealView", { couponId: "seen" })).counted, false);
  assert.equal((await shopper.call("trackStoreView", { storeId: "s1" })).counted, true);
  assert.equal((await shopper.call("trackStoreView", { storeId: "s1" })).counted, false);
  const { deals, trend, storeViews } = await owner.call("dealStats", {});
  assert.equal(storeViews, 1);
  assert.equal(deals.find((d) => d.id === "seen").visitors, 1);
  assert.equal(trend.at(-1).storeViews, 1);
  assert.equal(trend.length, 14);
  assert.equal(trend.at(-1).views, 1);
  assert.ok(trend.at(-1).redeemed >= 1);
  assert.equal(deals.find((d) => d.id === "seen").views, 1);
  const mp = deals.find((d) => d.id === "mp");
  assert.deepEqual([mp.claimed, mp.bought, mp.redeemed], [0, 1, 1]);

  await aDb.doc("ledger/sub_test").set({ storeId: "s1", type: "subscription_credit", amount: 425, createdAt: new Date() });
  await aDb.doc("membershipEvents/x_joined").set({ storeId: "s1", type: "joined", at: new Date() });
  const report = await owner.call("membershipReport", {});
  assert.equal(report.active, 1);
  assert.equal(report.months[0].revenue, 425);
  assert.equal(report.months[0].joined, 1);
});

test("trash: admin soft deletes and restores; owners only trash their own locations", async () => {
  await denied(owner.call("adminTrashUser", { uid: "shopper1", trashed: true }));
  await failsWith(admin.call("adminTrashUser", { uid: "shopper1", trashed: true }), /running membership/);
  await aDb.doc("users/shopper1").update({ subscription: null, storeSubs: {} });
  await admin.call("adminTrashUser", { uid: "shopper1", trashed: true });
  assert.deepEqual((await admin.call("adminListUsers", { trashed: true })).users.map((u) => u.uid), ["shopper1"]);
  await admin.call("adminTrashUser", { uid: "shopper1", trashed: false });
  assert.deepEqual((await admin.call("adminListUsers", { trashed: true })).users, []);

  const loc = (store) => ({ kind: "location", storeId: store, path: `stores/${store}/locations/x`, data: {} });
  await setDoc(doc(owner.db, "trash/mine"), loc("s1"));
  await denied(setDoc(doc(owner.db, "trash/theirs"), loc("s2")));
  await denied(setDoc(doc(owner.db, "trash/deal"), { ...loc("s1"), kind: "deal", path: "coupons/seen" }));
  await denied(getDoc(doc(owner.db, "trash/mine")));
  assert.ok((await getDoc(doc(admin.db, "trash/mine"))).exists());
});

test("quota counts coupons handed out; removed deals fail clearly", async () => {
  await aDb.doc("coupons/one").set({ ...baseCoupon, price: 0, status: "published", quota: 1, usedCount: 0 });
  await Promise.allSettled([shopper.call("claimCoupon", { couponId: "one" }), shopper.call("claimCoupon", { couponId: "one" })]);
  const mine = await aDb.collection("userCoupons").where("couponId", "==", "one").get();
  assert.equal(mine.size, 1);
  assert.equal((await aDb.doc("coupons/one").get()).data().soldCount, 1);
  await failsWith(other.call("claimCoupon", { couponId: "one" }), /sold out/);

  await aDb.doc("coupons/one").delete();
  await failsWith(shopper.call("createRedeemToken", { userCouponId: mine.docs[0].id }), /removed/);
});

/** Same steps as restoreFromTrash in apps/web/src/lib/trash.ts, run as the signed-in admin. */
async function restoreLikeWeb(db, id) {
  await runTransaction(db, async (tx) => {
    const ref = doc(db, "trash", id);
    const item = (await tx.get(ref)).data();
    if (!item) throw new Error("This item is no longer in the trash.");
    if (item.kind === "deal") {
      const store = (await tx.get(doc(db, "stores", String(item.data.storeId)))).data();
      if (!store || store.status === "deleted") throw new Error("Restore the store first: it is deleted or in the trash.");
    }
    const target = doc(db, item.path);
    if ((await tx.get(target)).exists()) throw new Error("Something with the same ID already exists.");
    tx.set(target, item.data);
    tx.delete(ref);
  });
}

test("trash: a deal comes back only once its store is back", async () => {
  await aDb.doc("stores/s9").set({ name: "Trash store", status: "deleted", ownerUid: "other1" });
  await aDb.doc("trash/coupons__gone").set({ kind: "deal", label: "Gone deal", path: "coupons/gone", storeId: "s9", data: { ...baseCoupon, storeId: "s9", title: "Gone deal" } });
  await failsWith(restoreLikeWeb(admin.db, "coupons__gone"), /Restore the store first/);
  assert.equal((await aDb.doc("coupons/gone").get()).exists, false);

  await updateDoc(doc(admin.db, "stores/s9"), { status: "suspended" });
  await restoreLikeWeb(admin.db, "coupons__gone");
  assert.equal((await aDb.doc("coupons/gone").get()).data().title, "Gone deal");
  assert.equal((await aDb.doc("trash/coupons__gone").get()).exists, false);
});

test("retire: held deals stay usable, then move to trash once nobody holds them", async () => {
  const redeemOnce = async (ucId) => {
    const { token } = await shopper.call("createRedeemToken", { userCouponId: ucId });
    const p = await staff.call("verifyRedeem", { token, locationId: "l1" });
    await staff.call("confirmRedeem", { redeemId: p.redeemId, locationId: "l1" });
  };
  await aDb.doc("coupons/rt").set({ ...baseCoupon, price: 0, status: "published", cooldownDays: 1, maxUses: 2, usedCount: 0 });
  await aDb.doc("userCoupons/ucR").set({ userId: "shopper1", couponId: "rt", storeId: "s1", status: "active" });

  await denied(other.call("retireDeal", { couponId: "rt" }));
  assert.deepEqual(await owner.call("retireDeal", { couponId: "rt" }), { trashed: false, holders: 1 });
  assert.equal((await aDb.doc("coupons/rt").get()).data().status, "retiring");
  await failsWith(other.call("claimCoupon", { couponId: "rt" }), /not available|no longer/i);
  await denied(updateDoc(doc(owner.db, "coupons/rt"), { status: "draft" }));

  await redeemOnce("ucR");
  assert.equal((await aDb.doc("userCoupons/ucR").get()).data().status, "active");
  assert.ok((await aDb.doc("coupons/rt").get()).exists);
  await aDb.doc("userCoupons/ucR").update({ nextAvailableAt: new Date(Date.now() - 1000) });
  await redeemOnce("ucR");
  const uc = (await aDb.doc("userCoupons/ucR").get()).data();
  assert.equal(uc.status, "redeemed");
  assert.equal(uc.useCount, 2);
  assert.equal((await aDb.doc("coupons/rt").get()).exists, false);
  assert.equal((await aDb.doc("trash/coupons__rt").get()).data().data.status, "published");

  await aDb.doc("coupons/rt2").set({ ...baseCoupon, status: "published", usedCount: 0 });
  assert.deepEqual(await admin.call("retireDeal", { couponId: "rt2" }), { trashed: true, holders: 0 });
  assert.ok((await aDb.doc("trash/coupons__rt2").get()).exists);
});

test("ended deals: no new sales, holders still redeem", async () => {
  await aDb.doc("coupons/en").set({ ...baseCoupon, price: 0, status: "published", usedCount: 0 });
  await aDb.doc("userCoupons/ucE").set({ userId: "shopper1", couponId: "en", storeId: "s1", status: "active" });
  await updateDoc(doc(owner.db, "coupons/en"), { status: "ended" });
  await failsWith(other.call("claimCoupon", { couponId: "en" }), /not available|no longer/i);
  assert.ok((await getDoc(doc(shopper.db, "coupons/en"))).exists());
  const { token } = await shopper.call("createRedeemToken", { userCouponId: "ucE" });
  const p = await staff.call("verifyRedeem", { token, locationId: "l1" });
  await staff.call("confirmRedeem", { redeemId: p.redeemId, locationId: "l1" });
  assert.equal((await aDb.doc("userCoupons/ucE").get()).data().status, "redeemed");
});
