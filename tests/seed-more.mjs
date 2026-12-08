// Extra areas and stores for LOCAL EMULATORS only: run `node seed.mjs` first, then this.
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
const { initializeApp } = await import("firebase-admin/app");
const { getFirestore, Timestamp } = await import("firebase-admin/firestore");

initializeApp({ projectId: "demo-mrhotdeals" });
const db = getFirestore();
const rand = (n) => Math.random() * n;

// [name, lat, lng, radiusKm, number of stores]
const areas = [
  ["Coachella Valley, CA", 33.72, -116.29, 40, 8],
  ["Palm Springs, CA", 33.8303, -116.5453, 12, 5],
  ["Temecula, CA", 33.4936, -117.1484, 20, 6],
  ["Riverside, CA", 33.9806, -117.3755, 20, 7],
  ["San Diego, CA", 32.7157, -117.1611, 25, 9],
  ["Los Angeles, CA", 34.0522, -118.2437, 30, 10],
];
const first = ["Golden", "Sunny", "Desert", "Blue", "Happy", "Little", "Royal", "Green", "Cactus", "Ocean"];
const second = ["Tacos", "Coffee", "Sushi", "Pizza", "Spa", "Car Wash", "Bakery", "Burgers", "Fitness", "Salon"];
const hours = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, { open: "10:00", close: "21:00" }]));

let n = 0;
for (const [index, [name, lat, lng, radiusKm, count]] of areas.entries()) {
  await db.doc(index === 0 ? "areas/cv" : `areas/demo-area-${index}`).set({ name, lat, lng, radiusKm, order: index, isActive: true });
  for (let i = 0; i < count; i++, n++) {
    const id = `demo-store-${n}`;
    const title = `${first[n % first.length]} ${second[(n * 3 + index) % second.length]}`;
    // A random point inside ~80% of the radius (1 degree of latitude is ~111 km).
    const km = rand(radiusKm * 0.8), angle = rand(Math.PI * 2);
    const at = { lat: lat + (km / 111) * Math.sin(angle), lng: lng + (km / (111 * Math.cos((lat * Math.PI) / 180))) * Math.cos(angle) };
    await db.doc(`stores/${id}`).set({
      name: title, status: "approved", canPublish: true, commissionRate: 0.15, balance: n % 3 ? Math.round(rand(40000)) : 0, categoryIds: ["food"], tags: [],
      logoUrl: `https://picsum.photos/seed/${id}/200`, createdAt: Timestamp.now(),
    });
    await db.doc(`stores/${id}/locations/l1`).set({
      storeId: id, label: name.split(",")[0], address: `${100 + n} Main St`, city: name.split(",")[0], state: "CA", zip: "92200", ...at, openingHours: hours,
    });
  }
}
// A few months of earnings and payouts for the test merchant (Joe's).
for (let i = 0; i < 6; i++) {
  const at = Timestamp.fromDate(new Date(Date.now() - i * 30 * 86400000));
  await db.doc(`ledger/demo-led-c${i}`).set({ storeId: "joes", type: "redeem_credit", amount: 4000 + Math.round(rand(9000)), createdAt: at });
  if (i > 0) {
    const amount = 3000 + Math.round(rand(6000));
    await db.doc(`payouts/demo-pay-${i}`).set({ storeId: "joes", amount, period: at.toDate().toISOString().slice(0, 7), reference: `BANK-${1000 + i}`, status: "paid", createdAt: at });
    await db.doc(`ledger/demo-led-p${i}`).set({ storeId: "joes", type: "payout", amount: -amount, createdAt: at });
  }
}
console.log(`added ${areas.length} areas and ${n} stores`);
