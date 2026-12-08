// Fill the project with random DEMO data, or remove it again.
//
//   node scripts/demo-data.js          add demo data
//   node scripts/demo-data.js remove   delete what the last run added
//   node scripts/demo-data.js images   add random photos to existing demo data
//
// Photos are random placeholders served by picsum.photos (not related to the deal).
//
// Uses your Firebase CLI login. Every id starts with "demo-", emails use
// example.test and accounts get no password, so nobody can sign in with them.
// With FIRESTORE_EMULATOR_HOST set it writes to the emulators instead.
const path = require("node:path");
const os = require("node:os");
const fs = require("node:fs");
const { execSync } = require("node:child_process");

const EMU = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = EMU ? "demo-mrhotdeals" : "mr-hot-deals";
const FS_BASE = EMU ? `http://${EMU}/v1` : "https://firestore.googleapis.com/v1";
const AUTH_BASE = EMU
  ? `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`
  : "https://identitytoolkit.googleapis.com/v1";
const DOCS = `projects/${PROJECT}/databases/(default)/documents`;
const MANIFEST = path.join(__dirname, `.demo-manifest-${PROJECT}.json`);

async function accessToken() {
  if (EMU) return "owner";
  const store = path.join(os.homedir(), ".config", "configstore", "firebase-tools.json");
  const refresh = JSON.parse(fs.readFileSync(store, "utf8"))?.tokens?.refresh_token;
  if (!refresh) throw new Error("Not logged in. Run `firebase login` first.");
  const root = execSync("npm root -g").toString().trim();
  const { getAccessToken } = require(path.join(root, "firebase-tools", "lib", "auth.js"));
  const scopes = ["https://www.googleapis.com/auth/cloud-platform", "https://www.googleapis.com/auth/firebase"];
  return (await getAccessToken(refresh, scopes)).access_token;
}

let token;
async function post(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(!EMU && { "x-goog-user-project": PROJECT }) },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error?.message ?? res.statusText);
  return json;
}

// ---- Firestore REST value encoding ---------------------------------------
const geo = (lat, lng) => ({ __geo: { latitude: lat, longitude: lng } });
function encode(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (v.__geo) return { geoPointValue: v.__geo };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  return { mapValue: { fields: fields(v) } };
}
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, encode(v)]));

// ---- Helpers ---------------------------------------------------------------
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[rand(0, arr.length - 1)];
const ago = (days) => new Date(Date.now() - days * 86_400_000 - rand(0, 36_000) * 1000);
const dayKey = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(d);
function geohash(lat, lng) {
  const B = "0123456789bcdefghjkmnpqrstuvwxyz";
  let la = [-90, 90], ln = [-180, 180], hash = "", bit = 0, ch = 0, even = true;
  while (hash.length < 9) {
    const r = even ? ln : la, v = even ? lng : lat, mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch |= 1 << (4 - bit); r[0] = mid; } else r[1] = mid;
    even = !even;
    if (bit < 4) bit++; else { hash += B[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

function build() {
  const docs = {}; // path -> data
  const set = (p, data) => { docs[p] = data; };
  const users = [];

  const categories = [["food", "Food & Drink", "restaurant"], ["dessert", "Dessert", "icecream"], ["beauty", "Beauty & Spa", "spa"], ["fun", "Activities", "attractions"], ["auto", "Auto", "directions_car"]];
  categories.forEach(([id, name, icon], i) => set(`categories/demo-${id}`, { name, icon, order: i, isActive: true }));

  [["coachella", "Coachella Valley, CA", 33.72, -116.29, 40], ["palmsprings", "Palm Springs, CA", 33.83, -116.545, 15], ["indio", "Indio, CA", 33.72, -116.215, 12]]
    .forEach(([id, name, lat, lng, radiusKm], i) => set(`areas/demo-${id}`, { name, lat, lng, radiusKm, order: i, isActive: true }));

  const shoppers = ["Ava", "Liam", "Mia", "Noah", "Zoe", "Ethan", "Ruby", "Lucas", "Nina", "Owen", "Ivy", "Mason"].map((name) => {
    const uid = `demo-user-${name.toLowerCase()}`;
    users.push({ localId: uid, email: `${name.toLowerCase()}@example.test`, displayName: `${name} (demo)` });
    set(`users/${uid}`, { displayName: `${name} (demo)`, isNewUser: Math.random() < 0.3 });
    return uid;
  });

  const spec = [
    ["sushi", "Demo Sushi House", "food", ["Sushi", "Happy Hour"]], ["froyo", "Demo Froyo Bar", "dessert", ["Frozen Yogurt"]],
    ["pizza", "Demo Pizza Co", "food", ["Pizza"]], ["spa", "Demo Desert Spa", "beauty", ["Massage", "Facial"]],
    ["golf", "Demo Mini Golf", "fun", ["Family"]], ["wash", "Demo Car Wash", "auto", ["Detailing"]],
    ["taco", "Demo Taco Stand", "food", ["Mexican"]], ["cafe", "Demo Sunrise Cafe", "food", ["Coffee", "Brunch"]],
  ];
  const cities = [["Palm Springs", "92262", 33.8303, -116.5453], ["Palm Desert", "92260", 33.7222, -116.3745], ["Indio", "92201", 33.7206, -116.2156], ["La Quinta", "92253", 33.6634, -116.31], ["Rancho Mirage", "92270", 33.7397, -116.4128]];
  const deals = ["25% Off Total Purchase", "Buy One Get One Free", "Free Kids Meal", "$10 Off $40", "Free Dessert", "Half Price Entry"];
  const hours = Object.fromEntries(["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, { open: "10:00", close: "21:00" }]));
  const coupons = [];
  const perStore = {};

  spec.forEach(([key, name, cat, tags], i) => {
    const storeId = `demo-store-${key}`;
    const status = i === 6 ? "pending" : i === 7 ? "suspended" : "approved";
    const ownerUid = `demo-owner-${key}`;
    users.push({ localId: ownerUid, email: `owner.${key}@example.test`, displayName: `${name} Owner`, claims: { role: "merchant_owner", storeId } });
    set(`merchantUsers/${ownerUid}`, { storeId, role: "owner", email: `owner.${key}@example.test`, displayName: `${name} Owner`, allowedLocationIds: [] });
    const staffUid = `demo-staff-${key}`;
    users.push({ localId: staffUid, email: `staff.${key}@example.test`, displayName: `${name} Staff`, claims: { role: "merchant_staff", storeId } });
    set(`merchantUsers/${staffUid}`, { storeId, role: "staff", email: `staff.${key}@example.test`, displayName: `${name} Staff`, allowedLocationIds: [] });
    perStore[storeId] = { balance: 0, staffUid, commission: 0.15, locations: [] };

    for (let l = 0; l < rand(1, 2); l++) {
      const [city, zip, lat0, lng0] = pick(cities);
      const lat = +(lat0 + (Math.random() - 0.5) * 0.04).toFixed(6), lng = +(lng0 + (Math.random() - 0.5) * 0.04).toFixed(6);
      const id = `demo-loc-${l + 1}`;
      perStore[storeId].locations.push(id);
      set(`stores/${storeId}/locations/${id}`, { storeId, label: city, address: `${rand(100, 9999)} Demo Ave`, city, state: "CA", zip, lat, lng, geo: { geohash: geohash(lat, lng), geopoint: geo(lat, lng) }, openingHours: hours });
    }
    for (let c = 0; c < rand(2, 3); c++) {
      const id = `demo-deal-${key}-${c + 1}`;
      const cStatus = status !== "approved" ? "draft" : c === 2 ? pick(["pendingReview", "rejected", "ended"]) : i === 4 && c === 1 ? "pendingReview" : "published";
      const coupon = {
        storeId, title: pick(deals), subtitle: `At ${name}`, images: [], conditions: ["Dine in only", "Cannot be combined with any other offer."], badges: [pick(["New", "Every 7 Days", "One-time Deal"])],
        price: pick([0, 0, 299, 499, 999]), currency: "usd", discountType: "freeItem", discountValue: 0, cooldownDays: pick([null, 7]), oneTimeOnly: false, combinable: false,
        allowedWeekdays: [], locationIds: [], categoryIds: [`demo-${cat}`], newUserOnly: false, quota: pick([null, 100]), usedCount: 0, status: cStatus,
        rejectReason: cStatus === "rejected" ? "Photo is missing." : null, createdAt: ago(rand(20, 60)),
      };
      set(`coupons/${id}`, coupon);
      if (cStatus === "published") coupons.push({ id, ...coupon });
    }
    set(`stores/${storeId}`, { name, ownerUid, categoryIds: [`demo-${cat}`], tags, phone: `+1 760 555 0${100 + i}`, website: "https://example.test", coverImages: [], commissionRate: 0.15, status, canPublish: status === "approved", timeZone: "America/Los_Angeles", balance: 0 });
  });

  // Orders, wallet, redemptions, ledger
  const platform = {}, storeDays = {};
  const bump = (storeId, when, inc) => {
    const day = dayKey(when);
    const p = (platform[day] ??= { day }), s = (storeDays[`${storeId}|${day}`] ??= { day, storeId });
    for (const [k, v] of Object.entries(inc)) { p[k] = (p[k] ?? 0) + v; s[k] = (s[k] ?? 0) + v; }
  };
  for (let n = 0; n < 120; n++) {
    const c = pick(coupons), userId = pick(shoppers), st = perStore[c.storeId], bought = ago(rand(0, 29));
    const paid = c.price > 0, orderId = paid ? `demo-order-${n}` : null, redeemed = Math.random() < 0.6;
    const refunded = paid && !redeemed && Math.random() < 0.15;
    if (paid) set(`orders/${orderId}`, { userId, couponId: c.id, storeId: c.storeId, amount: c.price, currency: "usd", status: refunded ? "refunded" : "paid", stripePaymentIntentId: `pi_demo_${n}`, createdAt: bought });
    set(`userCoupons/demo-uc-${n}`, { userId, couponId: c.id, storeId: c.storeId, orderId, status: refunded ? "refunded" : redeemed ? "redeemed" : "active", acquiredAt: bought, redeemedAt: redeemed ? bought : null });
    bump(c.storeId, bought, paid ? { purchases: 1, orders: 1, revenue: c.price, ...(refunded && { refunds: 1, refunded: c.price }) } : { claims: 1 });
    if (redeemed) {
      const credit = paid ? Math.round(c.price * (1 - st.commission)) : 0;
      set(`redemptions/demo-red-${n}`, { userId, userCouponId: `demo-uc-${n}`, couponId: c.id, storeId: c.storeId, locationId: pick(st.locations), staffUid: st.staffUid, amountCredited: credit, redeemedAt: bought });
      docs[`coupons/${c.id}`].usedCount++;
      bump(c.storeId, bought, { redemptions: 1, credited: credit });
      if (credit) { st.balance += credit; set(`ledger/demo-led-${n}`, { storeId: c.storeId, type: "redeem_credit", amount: credit, currency: "usd", refId: `demo-red-${n}`, createdAt: bought }); }
    }
  }
  // One payout for stores with a balance
  Object.entries(perStore).forEach(([storeId, st]) => {
    if (st.balance > 500) {
      const amount = Math.floor(st.balance / 2);
      set(`payouts/demo-pay-${storeId}`, { storeId, amount, period: dayKey(new Date()).slice(0, 7), reference: "DEMO-TRANSFER", status: "paid", createdAt: ago(1) });
      set(`ledger/demo-led-pay-${storeId}`, { storeId, type: "payout", amount: -amount, refId: `demo-pay-${storeId}`, createdAt: ago(1) });
      st.balance -= amount;
    }
    docs[`stores/${storeId}`].balance = st.balance;
  });
  Object.values(platform).forEach((d) => set(`statsDaily/${d.day}`, { ...d, newUsers: rand(0, 4), demo: true }));
  Object.values(storeDays).forEach((d) => set(`stores/${d.storeId}/statsDaily/${d.day}`, d));

  const published = coupons.map((c) => c.id);
  set("campaigns/demo-newuser", { title: "New User Special Treats", couponIds: published.slice(0, 3), audience: "newUser", order: 0, isActive: true, bannerUrl: null });
  set("campaigns/demo-weekend", { title: "Weekend Hot Picks", couponIds: published.slice(3, 7), audience: "all", order: 1, isActive: true, bannerUrl: null });

  ["Demo Bakery", "Demo Yoga Studio", "Demo Burger Joint"].forEach((businessName, i) =>
    set(`merchantApplications/demo-app-${i}`, { businessName, contactName: pick(["Sam", "Alex", "Jo"]), email: `apply${i}@example.test`, phone: "+1 760 555 0199", address: `${rand(100, 999)} Demo Blvd`, city: "Indio", state: "CA", zip: "92201", description: "Demo application.", status: i === 2 ? "rejected" : "submitted", rejectReason: i === 2 ? "Outside service area." : null, createdAt: ago(i + 1) }));

  for (let i = 0; i < 4; i++) {
    set(`notifications/demo-notif-${i}`, { title: pick(["Weekend deals are here", "New stores near you", "Last chance!"]), body: "Demo notification (not actually sent).", target: "all", result: {}, sentAt: ago(i * 3 + 1) });
    set(`auditLogs/demo-audit-${i}`, { actorUid: "demo-owner-sushi", actorEmail: "owner.sushi@example.test", actorType: "user", action: "update", collection: "coupons", docId: "demo-deal-sushi-1", storeId: "demo-store-sushi", summary: "Demo entry", changes: { title: { from: "Old title", to: "New title" } }, at: ago(i) });
  }
  return { docs, users };
}

async function commit(writes) {
  for (let i = 0; i < writes.length; i += 400) await post(`${FS_BASE}/${DOCS}:commit`, { writes: writes.slice(i, i + 400) });
}

// Stable random photo per record, in the recommended sizes.
const photo = (seed, w, h) => `https://picsum.photos/seed/${seed}/${w}/${h}`;
function imagesFor(p) {
  const [col, id, sub] = p.split("/");
  if (sub) return null;
  if (col === "stores") return { logoUrl: photo(`${id}-logo`, 512, 512), coverImages: [photo(`${id}-cover`, 1200, 600)] };
  if (col === "coupons") return { images: [photo(id, 1200, 800)] };
  if (col === "campaigns") return { bannerUrl: photo(id, 1200, 400) };
  return null;
}

async function images() {
  if (!fs.existsSync(MANIFEST)) throw new Error("No manifest found: run `node scripts/demo-data.js` first.");
  const { paths } = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  const writes = paths.filter(imagesFor).map((p) => {
    const data = imagesFor(p);
    // updateMask: only image fields change; deleted records are not recreated.
    return { update: { name: `${DOCS}/${p}`, fields: fields(data) }, updateMask: { fieldPaths: Object.keys(data) }, currentDocument: { exists: true } };
  });
  await commit(writes);
  console.log(`Added photos to ${writes.length} demo records in ${PROJECT}.`);
}

async function add() {
  const { docs, users } = build();
  // statsDaily ids are dates, so refuse to overwrite real counters.
  const real = await post(`${FS_BASE}/${DOCS}:runQuery`, { structuredQuery: { from: [{ collectionId: "statsDaily" }], limit: 200 } });
  const realDays = new Set(real.filter((r) => r.document && !r.document.fields?.demo?.booleanValue).map((r) => `statsDaily/${r.document.name.split("/").pop()}`));
  realDays.forEach((p) => delete docs[p]);

  const paths = Object.keys(docs);
  paths.forEach((p) => Object.assign(docs[p], imagesFor(p)));
  fs.writeFileSync(MANIFEST, JSON.stringify({ paths, users: users.map((u) => u.localId) }));
  for (const { claims, ...u } of users) {
    await post(`${AUTH_BASE}/projects/${PROJECT}/accounts`, u).catch((e) => { if (!/DUPLICATE|EXISTS/.test(e.message)) throw e; });
    if (claims) await post(`${AUTH_BASE}/projects/${PROJECT}/accounts:update`, { localId: u.localId, customAttributes: JSON.stringify(claims) });
  }
  await commit(paths.map((p) => ({ update: { name: `${DOCS}/${p}`, fields: fields(docs[p]) } })));
  console.log(`Added ${paths.length} documents and ${users.length} demo accounts to ${PROJECT}.`);
}

async function remove() {
  if (!fs.existsSync(MANIFEST)) throw new Error("No manifest found: nothing to remove.");
  const { paths, users } = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  await commit(paths.map((p) => ({ delete: `${DOCS}/${p}` })));
  await post(`${AUTH_BASE}/projects/${PROJECT}/accounts:batchDelete`, { localIds: users, force: true });
  fs.unlinkSync(MANIFEST);
  console.log(`Removed ${paths.length} documents and ${users.length} demo accounts from ${PROJECT}.`);
}

(async () => {
  token = await accessToken();
  await ({ remove, images }[process.argv[2]] ?? add)();
})().catch((e) => { console.error(e.message); process.exit(1); });
