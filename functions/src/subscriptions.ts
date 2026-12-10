/**
 * Membership (Stripe Subscriptions): monthly or yearly, prices set by an admin in
 * appConfig/subscription. When `enabled` is on, buyers need an active membership to
 * claim or buy deals; browsing stays open.
 *
 * Stripe webhook events needed (add to the same destination as payments):
 *   customer.subscription.created / updated / deleted
 */
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import Stripe from "stripe";
import { Col } from "./collections";
import { db, requireUser } from "./common";
import { STRIPE_SECRET_KEY, stripe } from "./stripe";

type Plan = "monthly" | "yearly";
const configRef = () => db.collection(Col.appConfig).doc("subscription");

async function loadConfig() {
  const c = (await configRef().get()).data() ?? {};
  return {
    enabled: c.enabled === true,
    currency: (c.currency as string) ?? "usd",
    amounts: { monthly: Number(c.monthlyCents ?? 0), yearly: Number(c.yearlyCents ?? 0) } as Record<Plan, number>,
    productId: c.stripeProductId as string | undefined,
    prices: (c.stripePrices ?? {}) as Partial<Record<Plan, { id: string; amount: number; currency: string }>>,
  };
}

/** Is this user a paying member right now? */
export async function isMember(uid: string): Promise<boolean> {
  const sub = (await db.collection(Col.users).doc(uid).get()).data()?.subscription;
  if (!sub || !["active", "trialing"].includes(sub.status)) return false;
  return !sub.currentPeriodEnd || sub.currentPeriodEnd.toMillis() > Date.now();
}

/** Throws when memberships are switched on and the user has none. */
export async function requireMembership(uid: string) {
  if (!(await loadConfig()).enabled) return;
  if (!(await isMember(uid))) throw new HttpsError("failed-precondition", "membership-required");
}

/** Makes sure Stripe has a product and a price matching the admin's current amount. */
async function ensurePrice(s: Stripe, plan: Plan) {
  const cfg = await loadConfig();
  const amount = cfg.amounts[plan];
  if (!(amount > 0)) throw new HttpsError("failed-precondition", "Memberships are not set up yet.");
  const known = cfg.prices[plan];
  if (known && known.amount === amount && known.currency === cfg.currency) return known.id;

  let productId = cfg.productId;
  if (!productId) productId = (await s.products.create({ name: "Mr. Hot Deals membership" })).id;
  const price = await s.prices.create({
    product: productId, unit_amount: amount, currency: cfg.currency,
    recurring: { interval: plan === "yearly" ? "year" : "month" },
  });
  await configRef().set({
    stripeProductId: productId,
    stripePrices: { ...cfg.prices, [plan]: { id: price.id, amount, currency: cfg.currency } },
  }, { merge: true });
  return price.id;
}

/** Mirrors a Stripe subscription onto the user's profile (read-only for the app). */
export async function syncSubscription(sub: Stripe.Subscription) {
  const uid = sub.metadata?.uid;
  if (!uid) return;
  const item = sub.items.data[0];
  await db.collection(Col.users).doc(uid).set({
    subscription: {
      id: sub.id,
      status: sub.status,
      plan: sub.metadata?.plan ?? (item?.price.recurring?.interval === "year" ? "yearly" : "monthly"),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      currentPeriodEnd: item ? Timestamp.fromMillis(item.current_period_end * 1000) : null,
      amount: item?.price.unit_amount ?? null,
      currency: sub.currency,
      updatedAt: FieldValue.serverTimestamp(),
    },
  }, { merge: true });
}

/** Returns PaymentSheet parameters for a new membership. */
export const createSubscription = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const plan: Plan = req.data?.plan === "yearly" ? "yearly" : "monthly";
  const userRef = db.collection(Col.users).doc(uid);
  const profile = (await userRef.get()).data();
  if (profile?.blocked) throw new HttpsError("permission-denied", "Account blocked.");
  if (await isMember(uid)) throw new HttpsError("already-exists", "You already have a membership.");

  const s = stripe();
  const name = (profile?.displayName as string | undefined) || undefined;
  const email = (profile?.email as string | undefined) || undefined;
  let customerId = profile?.stripeCustomerId as string | undefined;
  if (!customerId) {
    customerId = (await s.customers.create({ name, email, metadata: { uid } })).id;
    await userRef.set({ stripeCustomerId: customerId }, { merge: true });
  }
  const price = await ensurePrice(s, plan);
  const sub = await s.subscriptions.create({
    customer: customerId,
    items: [{ price }],
    payment_behavior: "default_incomplete",
    payment_settings: { save_default_payment_method: "on_subscription" },
    expand: ["latest_invoice.confirmation_secret"],
    metadata: { uid, plan },
  });
  const invoice = sub.latest_invoice as Stripe.Invoice | null;
  const clientSecret = invoice?.confirmation_secret?.client_secret;
  if (!clientSecret) throw new HttpsError("internal", "Could not start the payment.");
  const ephemeralKey = await s.ephemeralKeys.create({ customer: customerId }, { apiVersion: "2025-08-27.basil" });
  return { clientSecret, customerId, ephemeralKey: ephemeralKey.secret, subscriptionId: sub.id };
});

async function mySubscriptionId(uid: string) {
  const id = (await db.collection(Col.users).doc(uid).get()).data()?.subscription?.id as string | undefined;
  if (!id) throw new HttpsError("not-found", "No membership found.");
  return id;
}

/** Keeps access until the end of the paid period, then stops renewing. */
export const cancelSubscription = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const sub = await stripe().subscriptions.update(await mySubscriptionId(uid), { cancel_at_period_end: true });
  await syncSubscription(sub);
  return { ok: true };
});

export const resumeSubscription = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const sub = await stripe().subscriptions.update(await mySubscriptionId(uid), { cancel_at_period_end: false });
  await syncSubscription(sub);
  return { ok: true };
});
