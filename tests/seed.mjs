// Sample data for LOCAL EMULATORS only. Login: admin@example.test / emulator-only-pass
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
const { initializeApp } = await import("firebase-admin/app");
const { getAuth } = await import("firebase-admin/auth");
const { getFirestore, Timestamp } = await import("firebase-admin/firestore");

initializeApp({ projectId: "demo-mrhotdeals" });
const auth = getAuth(), db = getFirestore();
const user = async (uid, email, claims) => {
  await auth.createUser({ uid, email, password: "emulator-only-pass", displayName: uid }).catch(() => {});
  if (claims) await auth.setCustomUserClaims(uid, claims);
};
await user("admin", "admin@example.test", { role: "admin" });
await user("owner", "owner@example.test", { role: "merchant_owner", storeId: "joes" });
await user("buyer", "buyer@example.test");

const hours = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, { open: "10:00", close: "21:00" }]));
await db.doc("categories/food").set({ name: "Food & Drink", order: 0, isActive: true });
await db.doc("stores/joes").set({ name: "Joe's Sushi", status: "approved", canPublish: false, commissionRate: 0.15, balance: 18420, ownerUid: "owner", categoryIds: ["food"], tags: ["Sushi"], phone: "+1 760 555 0100" });
await db.doc("stores/joes/locations/l1").set({ storeId: "joes", label: "Bermuda Dunes", address: "40100 Washington St", city: "Bermuda Dunes", state: "CA", zip: "92203", lat: 33.7417, lng: -116.2911, openingHours: hours });
await db.doc("merchantUsers/owner").set({ storeId: "joes", role: "owner", email: "owner@example.test", allowedLocationIds: [] });
await db.doc("coupons/kids").set({ storeId: "joes", title: "Free Kids Meal", subtitle: "With the purchase of $20 or more", status: "pendingReview", price: 0, usedCount: 0, conditions: ["Dine in only", "Monday only"], badges: ["Monday Only"], images: [], createdAt: Timestamp.now() });
await db.doc("areas/cv").set({ name: "Coachella Valley, CA", lat: 33.72, lng: -116.29, radiusKm: 40, order: 0, isActive: true });
for (let i = 0; i < 30; i++) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(Date.now() - i * 86400000));
  const n = 3 + ((i * 7) % 11);
  await db.doc(`statsDaily/${day}`).set({ day, redemptions: n, claims: n + 4, purchases: n % 4, revenue: n * 350, credited: n * 280, newUsers: n % 5 });
}
for (let i = 0; i < 40; i++) {
  const when = new Date(Date.now() - (i % 20) * 86400000 - (i % 9) * 3600000);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(when);
  await db.doc(`redemptions/demo-r${i}`).set({ storeId: "joes", couponId: "kids", userId: "buyer", locationId: "l1", amountCredited: 280, redeemedAt: Timestamp.fromDate(when) });
  await db.doc(`stores/joes/statsDaily/${day}`).set({ day, storeId: "joes", redemptions: 2, credited: 560, claims: 3, purchases: 1 }, { merge: true });
}
await db.doc("users/buyer").set({ name: "Test Buyer", email: "buyer@example.test" }, { merge: true });
for (let i = 0; i < 6; i++) {
  const at = Timestamp.fromDate(new Date(Date.now() - i * 86400000));
  await db.doc(`userCoupons/demo-uc${i}`).set({ userId: "buyer", couponId: "kids", storeId: "joes", status: i % 2 ? "redeemed" : "active", acquiredAt: at, redeemedAt: i % 2 ? at : null });
}
console.log("seeded");
