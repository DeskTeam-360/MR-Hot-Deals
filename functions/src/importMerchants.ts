/**
 * One-off admin tool: replace every merchant (and everything hanging off them) with the
 * ten businesses from the onboarding documents. Admin only. `confirm: false` is a dry run.
 * Remove this file (and its export) once the import has been done.
 */
import { FieldValue, GeoPoint } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { audit } from "./audit";
import { Col } from "./collections";
import { getStorage } from "firebase-admin/storage";
import { auth, db, requireRole } from "./common";

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
function geohash(lat: number, lng: number, precision = 9): string {
  let latR = [-90, 90], lngR = [-180, 180];
  let hash = "", bit = 0, ch = 0, even = true;
  while (hash.length < precision) {
    const r = even ? lngR : latR;
    const v = even ? lng : lat;
    const mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch |= 1 << (4 - bit); r[0] = mid; } else { r[1] = mid; }
    if (even) lngR = r; else latR = r;
    even = !even;
    if (bit < 4) bit++; else { hash += BASE32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
const WEEK: Day[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
type Hours = Partial<Record<Day, { open: string; close: string }>>;
const days = (from: number, to: number, open: string, close: string): Hours =>
  Object.fromEntries(WEEK.slice(from, to + 1).map((d) => [d, { open, close }])) as Hours;
const daily = (open: string, close: string) => days(0, 6, open, close);

type Loc = { key: string; label: string; address: string; city: string; zip: string; lat: number; lng: number; hours: Hours };
type Link = { icon: string; value: string; label?: string };
type Seed = {
  key: string; logo?: string; name: string; categories: string[]; tags: string[]; links: Link[]; locations: Loc[];
  deal?: { title: string; subtitle: string; price: number; faceValue: number; discountValue: number; cooldownDays: number };
};

const SEEDS: Seed[] = [
  {
    key: "halfsies", logo: "https://d1w7312wesee68.cloudfront.net/ySj_SKIJpTtvwL2RbEUuytfsEgQ2O8uPXX-_ELLKNq4/ext:webp/quality:85/preset:large/plain/s3://toast-sites-resources-prod/restaurantImages/6d0cd47e-ce4a-4adc-a54f-86b14b482cfb/halfises%20co%20logo.png", name: "1/2sies Co.", categories: ["dessert", "food"], tags: ["Doughnuts", "Ice cream"],
    links: [{ icon: "call", value: "(760) 775-1298" }, { icon: "website", value: "https://12siesco.com" }, { icon: "menu", value: "https://12siesco.com/menu" }, { icon: "instagram", value: "https://www.instagram.com/1_2sies/" }],
    locations: [{ key: "main", label: "La Quinta", address: "50921 Washington St, Suite C-1", city: "La Quinta", zip: "92253", lat: 33.67917, lng: -116.29496, hours: { ...days(0, 4, "07:00", "21:30"), ...days(5, 6, "07:00", "22:00") } }],
  },
  {
    key: "alkobar", logo: "https://img1.wsimg.com/isteam/ip/55ead74a-979a-499b-8aff-f1175de2fb9b/blob.png", name: "Alkobar Quick Stop and Deli", categories: ["food", "deli"], tags: ["Deli", "Philly cheesesteak"],
    links: [{ icon: "call", value: "(760) 773-3359" }, { icon: "website", value: "https://alkobardeli.net" }, { icon: "menu", value: "https://alkobar-quick-stop-del-palm-desert.cloveronline.com", label: "Order" }, { icon: "instagram", value: "https://www.instagram.com/theoriginalalkobar/" }, { icon: "facebook", value: "https://www.facebook.com/61567670410301" }],
    locations: [{ key: "main", label: "Palm Desert", address: "42005 Cook St, Suite 110", city: "Palm Desert", zip: "92211", lat: 33.74301, lng: -116.35642, hours: { ...days(0, 4, "06:00", "18:00"), sat: { open: "07:00", close: "16:00" } } }],
  },
  {
    key: "drbike", logo: "https://images.squarespace-cdn.com/content/v1/694b29675caa377a6a6f1ef7/cc684b84-0823-4955-856b-3ff0cf4dbc6b/Dr.+Bike+Graphics.011.png?format=1500w", name: "Dr. Bike", categories: ["services", "bike"], tags: ["Mobile bike repair", "E-bike"],
    links: [{ icon: "call", value: "(760) 668-0640" }, { icon: "website", value: "https://www.drbike760.com" }, { icon: "instagram", value: "https://www.instagram.com/dr.bike760/" }, { icon: "facebook", value: "https://www.facebook.com/profile.php?id=61588527145220" }],
    locations: [],
  },
  {
    key: "graphicjoe", logo: "https://graphic-joe.com/cdn/shop/files/graphic-joe-logo-black_3e907bcf-d642-4ba1-9e3c-26281e75cdd3.png?v=1707602159&width=1500", name: "Graphic Joe", categories: ["services", "shop", "print"], tags: ["Custom stickers", "Printing"],
    links: [{ icon: "website", value: "https://graphic-joe.com" }, { icon: "instagram", value: "https://www.instagram.com/graphicjoe_/" }, { icon: "facebook", value: "https://www.facebook.com/GraphicJo3" }, { icon: "tiktok", value: "https://www.tiktok.com/@graphicjoedesigns" }],
    locations: [],
  },
  {
    key: "joessushi", logo: "https://joescabowaysushi.net/wp-content/uploads/2024/11/LogoWJoes.jpg", name: "Joe's Sushi", categories: ["food", "sushi"], tags: ["Sushi", "Fusion"],
    links: [{ icon: "call", value: "(760) 360-7849", label: "Bermuda Dunes" }, { icon: "website", value: "https://joescabowaysushi.net" }, { icon: "facebook", value: "https://www.facebook.com/JoesSushi" }],
    locations: [
      { key: "bd", label: "Bermuda Dunes", address: "40100 Washington St, Suite 131", city: "Bermuda Dunes", zip: "92203", lat: 33.75694, lng: -116.30295, hours: { ...days(0, 4, "11:00", "20:00"), ...days(5, 6, "12:00", "20:00") } },
      { key: "co", label: "Coachella", address: "83103 Avenue 48, Suite 1F", city: "Coachella", zip: "92236", lat: 33.69898, lng: -116.21436, hours: { ...days(0, 3, "11:00", "21:30"), fri: { open: "11:00", close: "22:00" }, ...days(5, 6, "12:00", "21:30") } },
    ],
  },
  {
    key: "paradise", logo: "https://paradisecove.cafe/wp-content/uploads/2023/10/PCC-Logo.png", name: "Paradise Cove Cafe", categories: ["food", "breakfast"], tags: ["Breakfast", "Pancakes"],
    links: [{ icon: "call", value: "(760) 779-1617" }, { icon: "website", value: "http://paradisecove.cafe/" }, { icon: "menu", value: "https://paradisecove.cafe/menu/" }, { icon: "instagram", value: "https://www.instagram.com/paradisecovecafe/" }],
    locations: [{ key: "main", label: "Palm Desert", address: "44150 Town Center Way, Suite B5", city: "Palm Desert", zip: "92260", lat: 33.72797, lng: -116.39605, hours: daily("07:00", "14:00") }],
    deal: { title: "$5 Pancake Combo", subtitle: "Two buttermilk pancakes, two slices of thick-cut applewood smoked bacon and one cage-free egg", price: 0, faceValue: 1250, discountValue: 1250, cooldownDays: 30 },
  },
  {
    key: "pedego", logo: "https://llp-assets.meetsoci.com/live/assets/pedegoelectricbikes/images/favicon/apple-touch-icon.png", name: "Pedego La Quinta", categories: ["shop", "bike", "services"], tags: ["E-bikes", "Rentals", "Repairs"],
    links: [{ icon: "call", value: "(760) 972-4017" }, { icon: "website", value: "https://dealers.pedegoelectricbikes.com/pages/dealers/la-quinta" }, { icon: "instagram", value: "https://www.instagram.com/pedegolq" }, { icon: "facebook", value: "https://www.facebook.com/1554372698173004" }],
    locations: [{ key: "main", label: "Old Town La Quinta", address: "78134 Calle Tampico, Suite 130", city: "La Quinta", zip: "92253", lat: 33.67816, lng: -116.28824, hours: daily("09:00", "17:00") }],
  },
  {
    key: "perfectpint", logo: "https://static.wixstatic.com/media/520349_10463ff4de3e4161bba7b04095e32104~mv2.png", name: "Perfect Pint", categories: ["dessert", "food"], tags: ["Frozen custard", "Dessert"],
    links: [{ icon: "website", value: "http://www.perfectpint760.com" }, { icon: "instagram", value: "https://www.instagram.com/perfectpint760" }, { icon: "facebook", value: "https://www.facebook.com/perfectpint760" }],
    locations: [
      { key: "pd", label: "Palm Desert", address: "73545 El Paseo, Suite 2500", city: "Palm Desert", zip: "92260", lat: 33.71984, lng: -116.37874, hours: daily("12:00", "20:00") },
      { key: "cab", label: "Cabazon", address: "48400 Seminole Dr", city: "Cabazon", zip: "92230", lat: 33.93129, lng: -116.82004, hours: {} },
      { key: "ont", label: "Ontario Mills", address: "1 Mills Circle", city: "Ontario", zip: "91764", lat: 34.07361, lng: -117.55415, hours: { ...days(0, 3, "12:00", "22:00"), ...days(4, 5, "12:00", "00:00"), sun: { open: "12:00", close: "23:00" } } },
      { key: "or", label: "The Outlets at Orange", address: "20 City Blvd W", city: "Orange", zip: "92868", lat: 33.78277, lng: -117.89233, hours: {} },
    ],
    deal: { title: "Save $8 on 4 Half Pints", subtitle: "Mix and match any 4 single-serving Half Pints", price: 0, faceValue: 800, discountValue: 800, cooldownDays: 7 },
  },
  {
    key: "taco760", logo: "https://tacoshops760.com/pluto-images/funnel/images/ca96b05e-96f2-486b-98ba-518896e2ec04?w=192&h=192&dpr=1&format=png&fit=contain", name: "Taco Shop 760", categories: ["food", "mexican"], tags: ["Mexican", "Birria"],
    links: [{ icon: "call", value: "(760) 347-5339" }, { icon: "website", value: "https://tacoshops760.com" }, { icon: "menu", value: "https://tacoshops760.com/menu" }, { icon: "instagram", value: "https://www.instagram.com/tacoshop760/" }, { icon: "facebook", value: "https://www.facebook.com/TACOSHOP760" }],
    locations: [
      { key: "calhoun", label: "Indio - Calhoun St (take-out)", address: "46490 Calhoun St", city: "Indio", zip: "92201", lat: 33.71153, lng: -116.20763, hours: daily("10:00", "21:00") },
      { key: "hwy111", label: "Indio - Hwy 111", address: "81096 CA-111, Suite E", city: "Indio", zip: "92201", lat: 33.70749, lng: -116.25, hours: daily("09:45", "21:00") },
      { key: "coachella", label: "Coachella", address: "48975 Grapefruit Blvd, Suite 3", city: "Coachella", zip: "92236", lat: 33.69347, lng: -116.1864, hours: daily("09:45", "21:00") },
    ],
  },
  {
    key: "tkb", logo: "https://www.tkbbakery.com/uploads/b/f1a64170-1254-11eb-b5bb-03b08c896b44/Tiny%20TKB%20Logo.png", name: "TKB Bakery & Deli", categories: ["food", "bakery", "deli"], tags: ["Bakery", "Deli", "Sandwiches"],
    links: [{ icon: "call", value: "(760) 775-8330" }, { icon: "website", value: "https://www.tkbbakery.com" }, { icon: "menu", value: "https://tkbbakery.com/s/order", label: "Order" }, { icon: "instagram", value: "https://www.instagram.com/tkbbakery" }, { icon: "facebook", value: "https://www.facebook.com/tkbdeli/" }, { icon: "tiktok", value: "https://www.tiktok.com/@tkbbakerydeli" }],
    locations: [{ key: "main", label: "Indio", address: "45334 Golf Center Pkwy", city: "Indio", zip: "92201", lat: 33.72722, lng: -116.19985, hours: { ...days(0, 5, "08:00", "19:00"), sun: { open: "09:00", close: "17:00" } } }],
  },
];

/** Copy a logo from the business website into Storage (so the app never hot-links it). Falls back to the source URL. */
async function storeLogo(storeId: string, url: string): Promise<string> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; MrHotDealsImport/1.0)" }, signal: AbortSignal.timeout(20000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) throw new Error(`bad response ${res.status} ${type}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > 5_000_000) throw new Error("logo too large");
    const ext = type.includes("png") ? "png" : type.includes("jpeg") || type.includes("jpg") ? "jpg" : type.includes("webp") ? "webp" : "png";
    const bucket = getStorage().bucket();
    const path = `stores/${storeId}/logo.${ext}`;
    const token = crypto.randomUUID();
    await bucket.file(path).save(bytes, { contentType: type, metadata: { metadata: { firebaseStorageDownloadTokens: token } } });
    return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  } catch {
    return url;
  }
}

/** Top-level collections that are wiped (stores and coupons are handled separately, with their subcollections). */
const WIPE = [Col.merchantUsers, Col.userCoupons, Col.orders, Col.redemptions, Col.ledger, Col.payouts, Col.reviews, Col.statsDaily] as const;

export const adminImportMerchants = onCall({ timeoutSeconds: 540, memory: "512MiB" }, async (req) => {
  const { uid } = requireRole(req, "admin");
  const confirm = req.data?.confirm === true;

  const count = async (name: string) => (await db.collection(name).count().get()).data().count;
  const before: Record<string, number> = {};
  for (const name of [Col.stores, Col.coupons, ...WIPE]) before[name] = await count(name);
  if (!confirm) {
    return { dryRun: true, willDelete: before, willCreate: SEEDS.map((s) => ({ name: s.name, locations: s.locations.length, deal: s.deal?.title ?? null })) };
  }

  // 1) Merchant logins lose their store link (the sign-in accounts themselves stay).
  const merchantUids = (await db.collection(Col.merchantUsers).get()).docs.map((d) => d.id);
  for (const id of merchantUids) {
    const user = await auth.getUser(id).catch(() => null);
    const claims = { ...(user?.customClaims ?? {}) } as Record<string, unknown>;
    if (user && typeof claims.role === "string" && claims.role.startsWith("merchant")) {
      delete claims.role; delete claims.storeId;
      await auth.setCustomUserClaims(id, claims);
    }
  }

  // 2) Wipe stores and coupons with their subcollections, then everything that points at them.
  await db.recursiveDelete(db.collection(Col.stores));
  await db.recursiveDelete(db.collection(Col.coupons));
  for (const name of WIPE) await db.recursiveDelete(db.collection(name));

  // 3) Create the new merchants.
  const categories = (await db.collection(Col.categories).get()).docs.map((d) => ({ id: d.id, name: String(d.data().name ?? "").toLowerCase() }));
  const matchCategories = (hints: string[]) => [...new Set(hints.flatMap((h) => categories.filter((c) => c.name.includes(h)).map((c) => c.id)))];
  const created: { name: string; storeId: string; couponId: string | null }[] = [];
  for (const s of SEEDS) {
    const links = s.links.map((l) => ({ icon: l.icon, value: l.value, ...(l.label && { label: l.label }) }));
    const first = (icon: string) => links.find((l) => l.icon === icon)?.value ?? null;
    const storeRef = db.collection(Col.stores).doc();
    await storeRef.set({
      name: s.name, status: "approved", canPublish: true, commissionRate: 0.15, balance: 0, ownerUid: "",
      categoryIds: matchCategories(s.categories), tags: s.tags, coverImages: [], logoUrl: s.logo ? await storeLogo(storeRef.id, s.logo) : null,
      links, phone: first("call"), website: first("website"), menuUrl: first("menu"), instagram: first("instagram"),
      timeZone: "America/Los_Angeles", premium: false, mapIcon: null, mapLabel: null,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    });
    const locIds: string[] = [];
    for (const l of s.locations) {
      const ref = storeRef.collection(Col.locations).doc();
      locIds.push(ref.id);
      await ref.set({
        storeId: storeRef.id, label: l.label, address: l.address, city: l.city, state: "CA", zip: l.zip,
        lat: l.lat, lng: l.lng, needsCoordinates: false, openingHours: l.hours,
        geo: { geohash: geohash(l.lat, l.lng), geopoint: new GeoPoint(l.lat, l.lng) },
      });
    }
    let couponId: string | null = null;
    if (s.deal) {
      const ref = db.collection(Col.coupons).doc();
      couponId = ref.id;
      await ref.set({
        storeId: storeRef.id, title: s.deal.title, subtitle: s.deal.subtitle, images: [], conditions: [], badges: [],
        price: s.deal.price, currency: "usd", discountType: "fixed", discountValue: s.deal.discountValue,
        cooldownDays: s.deal.cooldownDays, oneTimeOnly: false, combinable: false, newUserOnly: false, allowedWeekdays: [],
        locationIds: locIds, categoryIds: matchCategories(s.categories), startAt: null, endAt: null, quota: null,
        faceValue: s.deal.faceValue, minSpend: null, usage: "any", status: "published", usedCount: 0,
        createdBy: uid, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
      });
    }
    created.push({ name: s.name, storeId: storeRef.id, couponId });
  }
  await audit({ actorUid: uid, action: "import-merchants", collection: Col.stores, docId: "*", summary: `Replaced all merchants with ${SEEDS.length} imported ones`, changes: { deleted: before } });
  return { dryRun: false, deleted: before, created };
});
