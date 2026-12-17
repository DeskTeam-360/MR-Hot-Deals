/**
 * Per-store memberships. An admin picks which stores may offer them
 * (stores/{id}.plansAllowed); the owner defines up to 3 plans (stores/{id}.plans)
 * and marks deals as member-only (coupons/{id}.memberPlanIds).
 *
 * Money lands in the platform Stripe account; every paid invoice credits the store
 * balance, net of its commission.
 *
 * Stripe webhook events needed: customer.subscription.* and invoice.paid
 */
import { randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import Stripe from "stripe";
import { Col } from "./collections";
import { db, requireRole, requireUser } from "./common";
import { STRIPE_SECRET_KEY, stripe } from "./stripe";

export const MAX_PLANS = 3;
export type StorePlan = { id: string; name: string; cents: number; interval: "month" | "year"; perks: string };

const storeRef = (id: string) => db.collection(Col.stores).doc(id);

/** Is this the buyer's live membership of the store, on one of these plans? */
/** Plan name of a live membership with this store, or null. Shown to staff at redemption. */
export function liveMembership(profile: FirebaseFirestore.DocumentData | undefined, storeId: string): string | null {
  const sub = profile?.storeSubs?.[storeId];
  if (!sub || !["active", "trialing"].includes(sub.status)) return null;
  if (sub.currentPeriodEnd && sub.currentPeriodEnd.toMillis() <= Date.now()) return null;
  return sub.planName ?? "Member";
}

export async function hasStorePlan(uid: string, storeId: string, planIds: string[]) {
  const sub = (await db.collection(Col.users).doc(uid).get()).data()?.storeSubs?.[storeId];
  if (!sub || !["active", "trialing"].includes(sub.status) || !planIds.includes(sub.planId)) return false;
  return !sub.currentPeriodEnd || sub.currentPeriodEnd.toMillis() > Date.now();
}

/**
 * What this buyer pays, after checking who the deal is for. Members of the store
 * get `memberPrice` when the deal has a valid one (Stripe needs at least 50 cents).
 */
export async function priceForBuyer(uid: string, coupon: FirebaseFirestore.DocumentData): Promise<number> {
  const price: number = coupon.price ?? 0;
  if (!coupon.nonMembersOnly && coupon.memberPrice == null) return price;
  const profile = (await db.collection(Col.users).doc(uid).get()).data();
  const member = liveMembership(profile, coupon.storeId) !== null;
  if (coupon.nonMembersOnly && member) {
    throw new HttpsError("failed-precondition", "This deal is for customers who are not members yet.");
  }
  const special: number = coupon.memberPrice ?? 0;
  return member && special >= 50 && special < price ? special : price;
}

/** Throws when a deal is for members of the store and this buyer is not one. */
export async function requireStorePlan(uid: string, coupon: FirebaseFirestore.DocumentData) {
  const ids: string[] = coupon.memberPlanIds ?? [];
  if (ids.length && !(await hasStorePlan(uid, coupon.storeId, ids))) {
    throw new HttpsError("failed-precondition", "This deal is for members of this business.");
  }
}

/** Owner (or admin) replaces the store's plans. */
export const saveStorePlans = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const who = requireRole(req, "merchant_owner", "admin");
  const storeId = String((who.role === "admin" ? req.data?.storeId : who.storeId) ?? "");
  if (!storeId) throw new HttpsError("invalid-argument", "Pick a store.");
  const store = (await storeRef(storeId).get()).data();
  if (!store) throw new HttpsError("not-found", "Store not found.");
  if (store.plansAllowed !== true) throw new HttpsError("permission-denied", "Memberships are not enabled for this store.");

  const input = Array.isArray(req.data?.plans) ? (req.data.plans as Record<string, unknown>[]) : [];
  if (input.length > MAX_PLANS) throw new HttpsError("invalid-argument", `At most ${MAX_PLANS} plans.`);
  const old = new Set(((store.plans ?? []) as StorePlan[]).map((p) => p.id));
  const plans: StorePlan[] = input.map((p) => {
    const name = String(p?.name ?? "").trim();
    const cents = Number(p?.cents);
    if (!name || name.length > 40) throw new HttpsError("invalid-argument", "Each plan needs a name (up to 40 characters).");
    if (!Number.isInteger(cents) || cents < 100 || cents > 100_000) {
      throw new HttpsError("invalid-argument", "Price must be between $1 and $1,000.");
    }
    const id = typeof p.id === "string" && old.has(p.id) ? p.id : randomBytes(6).toString("hex");
    return { id, name, cents, interval: p.interval === "year" ? "year" : "month", perks: String(p.perks ?? "").trim().slice(0, 600) };
  });
  if (new Set(plans.map((p) => p.id)).size !== plans.length) throw new HttpsError("invalid-argument", "Duplicate plan.");

  // A member-only deal must never be left without a plan that opens it.
  const kept = new Set(plans.map((p) => p.id));
  const deals = await db.collection(Col.coupons).where("storeId", "==", storeId).get();
  const orphan = deals.docs.map((d) => d.data()).find((c) => {
    const ids: string[] = c.memberPlanIds ?? [];
    return c.status !== "ended" && ids.length > 0 && !ids.some((i) => kept.has(i));
  });
  if (orphan) throw new HttpsError("failed-precondition", `"${orphan.title}" is only for a plan you are removing. Change that deal first.`);

  await storeRef(storeId).update({ plans });
  // Show the plans in Stripe straight away. If Stripe is unreachable they are created at the first sign-up.
  try {
    const s = stripe();
    for (const plan of plans) await ensurePrice(s, storeId, store.name, plan);
  } catch (e) {
    console.warn("Stripe products not created yet:", (e as Error).message);
  }
  return { plans };
});

/** How a plan is named inside Stripe, so the store is recognisable there. The app shows the plan name only. */
export const stripeLabel = (storeName: string, planName: string) => `MHD - ${storeName} - ${planName}`;

/** A Stripe price per plan and amount, remembered server-side. A rename gets a new one. */
async function ensurePrice(s: Stripe, storeId: string, storeName: string, plan: StorePlan) {
  const ref = db.collection("storePlanPrices").doc(`${storeId}_${plan.id}_${plan.cents}_${plan.interval}`);
  const label = stripeLabel(storeName, plan.name);
  const known = (await ref.get()).data();
  if (known?.priceId && known.label === label) return known.priceId as string;
  const price = await s.prices.create({
    unit_amount: plan.cents, currency: "usd", recurring: { interval: plan.interval },
    product_data: { name: label },
  });
  await ref.set({ priceId: price.id, label });
  return price.id;
}

/** Returns PaymentSheet parameters for joining a store's plan. */
export const createStoreSubscription = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const storeId = String(req.data?.storeId ?? "");
  const store = storeId ? (await storeRef(storeId).get()).data() : undefined;
  if (!store || store.status !== "approved" || store.plansAllowed !== true) {
    throw new HttpsError("not-found", "Membership not available.");
  }
  const plan = ((store.plans ?? []) as StorePlan[]).find((p) => p.id === req.data?.planId);
  if (!plan) throw new HttpsError("not-found", "Membership not available.");

  const userRef = db.collection(Col.users).doc(uid);
  const profile = (await userRef.get()).data();
  if (profile?.blocked) throw new HttpsError("permission-denied", "Account blocked.");
  const current = profile?.storeSubs?.[storeId];
  if (current && ["active", "trialing", "past_due"].includes(current.status)) {
    throw new HttpsError("already-exists", "You already have a membership with this business.");
  }

  const s = stripe();
  const name = (profile?.displayName as string | undefined) || undefined;
  const email = (profile?.email as string | undefined) || undefined;
  let customerId = profile?.stripeCustomerId as string | undefined;
  if (!customerId) {
    customerId = (await s.customers.create({ name, email, metadata: { uid } })).id;
    await userRef.set({ stripeCustomerId: customerId }, { merge: true });
  }
  const price = await ensurePrice(s, storeId, store.name, plan);
  const sub = await s.subscriptions.create({
    customer: customerId,
    items: [{ price }],
    description: stripeLabel(store.name, plan.name),
    payment_behavior: "default_incomplete",
    payment_settings: { save_default_payment_method: "on_subscription" },
    expand: ["latest_invoice.confirmation_secret"],
    metadata: { uid, storeId, planId: plan.id, planName: plan.name },
  });
  const invoice = sub.latest_invoice as Stripe.Invoice | null;
  const clientSecret = invoice?.confirmation_secret?.client_secret;
  if (!clientSecret) throw new HttpsError("internal", "Could not start the payment.");
  const ephemeralKey = await s.ephemeralKeys.create({ customer: customerId }, { apiVersion: "2025-08-27.basil" });
  return { clientSecret, customerId, ephemeralKey: ephemeralKey.secret };
});

async function setCancel(uid: string, storeId: string, cancel: boolean) {
  const id = (await db.collection(Col.users).doc(uid).get()).data()?.storeSubs?.[storeId]?.id as string | undefined;
  if (!id) throw new HttpsError("not-found", "No membership found.");
  await syncStoreSubscription(await stripe().subscriptions.update(id, { cancel_at_period_end: cancel }));
  return { ok: true };
}

export const cancelStoreSubscription = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) =>
  setCancel(requireUser(req), String(req.data?.storeId ?? ""), true));

export const resumeStoreSubscription = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) =>
  setCancel(requireUser(req), String(req.data?.storeId ?? ""), false));

/** Mirrors a store subscription onto users/{uid}.storeSubs.{storeId}. */
export async function syncStoreSubscription(sub: Stripe.Subscription) {
  const { uid, storeId, planId, planName } = sub.metadata ?? {};
  if (!uid || !storeId) return;
  const ref = db.collection(Col.users).doc(uid);
  const user = await ref.get();
  if (!user.exists) return; // account deleted
  const current = user.data()?.storeSubs?.[storeId];
  const live = ["active", "trialing"];
  // Late events of an older, abandoned checkout must not replace a live membership.
  if (current && current.id !== sub.id && live.includes(current.status) && !live.includes(sub.status)) return;
  // History for the owner's membership report. One event per subscription and kind.
  const events = db.collection("membershipEvents");
  if (live.includes(sub.status)) {
    await events.doc(`${sub.id}_joined`).create({ storeId, type: "joined", at: FieldValue.serverTimestamp() }).catch(() => undefined);
  }
  if (sub.status === "canceled" || (live.includes(sub.status) && sub.cancel_at_period_end)) {
    if (current?.id === sub.id) {
      await events.doc(`${sub.id}_cancelled`).create({ storeId, type: "cancelled", at: FieldValue.serverTimestamp() }).catch(() => undefined);
    }
  } else if (live.includes(sub.status)) {
    await events.doc(`${sub.id}_cancelled`).delete(); // resumed
  }
  const item = sub.items.data[0];
  await ref.set({
    storeSubs: {
      [storeId]: {
        id: sub.id, status: sub.status, planId: planId ?? null, planName: planName ?? null,
        cancelAtPeriodEnd: sub.cancel_at_period_end,
        currentPeriodEnd: item ? Timestamp.fromMillis(item.current_period_end * 1000) : null,
        amount: item?.price.unit_amount ?? null,
        interval: item?.price.recurring?.interval ?? null,
        updatedAt: FieldValue.serverTimestamp(),
      },
    },
  }, { merge: true });
}

/** A paid invoice of a store membership credits that store, once per invoice. */
export async function creditStoreInvoice(invoice: Stripe.Invoice) {
  const details = invoice.parent?.subscription_details;
  const storeId = details?.metadata?.storeId;
  if (!storeId || !(invoice.amount_paid > 0)) return;
  const ledgerRef = db.collection(Col.ledger).doc(`sub_${invoice.id}`);
  await db.runTransaction(async (tx) => {
    if ((await tx.get(ledgerRef)).exists) return;
    const store = (await tx.get(storeRef(storeId))).data();
    if (!store) return;
    const credit = Math.round(invoice.amount_paid * (1 - (store.commissionRate ?? 0.15)));
    tx.set(ledgerRef, {
      storeId, type: "subscription_credit", amount: credit, currency: invoice.currency,
      refId: invoice.id, createdAt: FieldValue.serverTimestamp(),
    });
    tx.set(storeRef(storeId), { balance: FieldValue.increment(credit) }, { merge: true });
  });
}

/** Stops every subscription of a buyer at once (account deletion). */
export async function cancelAllSubscriptions(profile: FirebaseFirestore.DocumentData | undefined) {
  const ids = [profile?.subscription, ...Object.values(profile?.storeSubs ?? {})]
    .filter((s: any) => s?.id && !["canceled", "incomplete_expired"].includes(s.status))
    .map((s: any) => s.id as string);
  for (const id of ids) await stripe().subscriptions.cancel(id);
}
