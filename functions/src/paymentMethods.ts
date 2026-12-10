/**
 * Buyer payment settings: saved cards and membership invoices.
 * Card numbers never touch our servers; Stripe holds them, we only list what Stripe returns.
 */
import { HttpsError, onCall } from "firebase-functions/v2/https";
import Stripe from "stripe";
import { Col } from "./collections";
import { db, requireUser } from "./common";
import { STRIPE_SECRET_KEY, stripe } from "./stripe";

/** The user's Stripe customer id, or null when they never paid for anything. */
async function existingCustomer(uid: string): Promise<string | null> {
  return ((await db.collection(Col.users).doc(uid).get()).data()?.stripeCustomerId as string | undefined) ?? null;
}

async function ensureCustomer(s: Stripe, uid: string): Promise<string> {
  const found = await existingCustomer(uid);
  if (found) return found;
  const profile = (await db.collection(Col.users).doc(uid).get()).data();
  const id = (await s.customers.create({
    name: (profile?.displayName as string | undefined) || undefined,
    email: (profile?.email as string | undefined) || undefined,
    metadata: { uid },
  })).id;
  await db.collection(Col.users).doc(uid).set({ stripeCustomerId: id }, { merge: true });
  return id;
}

async function defaultMethodId(s: Stripe, customerId: string): Promise<string | null> {
  const c = await s.customers.retrieve(customerId);
  if (c.deleted) return null;
  const d = c.invoice_settings.default_payment_method;
  return typeof d === "string" ? d : d?.id ?? null;
}

export const listPaymentMethods = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const customerId = await existingCustomer(uid);
  if (!customerId) return { cards: [] };
  const s = stripe();
  const [list, def] = await Promise.all([s.paymentMethods.list({ customer: customerId, type: "card", limit: 20 }), defaultMethodId(s, customerId)]);
  return {
    cards: list.data.map((m, i) => ({
      id: m.id, brand: m.card?.brand ?? "card", last4: m.card?.last4 ?? "", expMonth: m.card?.exp_month ?? 0, expYear: m.card?.exp_year ?? 0,
      isDefault: def ? m.id === def : i === 0,
    })),
  };
});

/** PaymentSheet parameters for saving a new card without charging it. */
export const createSetupIntent = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const s = stripe();
  const customerId = await ensureCustomer(s, uid);
  const intent = await s.setupIntents.create({ customer: customerId, payment_method_types: ["card"], metadata: { uid } });
  const ephemeralKey = await s.ephemeralKeys.create({ customer: customerId }, { apiVersion: "2025-08-27.basil" });
  return { clientSecret: intent.client_secret, customerId, ephemeralKey: ephemeralKey.secret };
});

async function ownCard(s: Stripe, uid: string, id: string) {
  const customerId = await existingCustomer(uid);
  const pm = customerId ? await s.paymentMethods.retrieve(id).catch(() => null) : null;
  if (!customerId || !pm || pm.customer !== customerId) throw new HttpsError("not-found", "Card not found.");
  return { customerId, pm };
}

export const setDefaultPaymentMethod = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const s = stripe();
  const { customerId, pm } = await ownCard(s, uid, String(req.data?.id ?? ""));
  await s.customers.update(customerId, { invoice_settings: { default_payment_method: pm.id } });
  return { ok: true };
});

export const removePaymentMethod = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const s = stripe();
  const { pm } = await ownCard(s, uid, String(req.data?.id ?? ""));
  // A card that pays for a running membership can't be the only one left.
  const sub = (await db.collection(Col.users).doc(uid).get()).data()?.subscription;
  if (sub && ["active", "trialing", "past_due"].includes(sub.status) && !sub.cancelAtPeriodEnd) {
    const cards = await s.paymentMethods.list({ customer: pm.customer as string, type: "card", limit: 2 });
    if (cards.data.length <= 1) throw new HttpsError("failed-precondition", "Add another card or cancel your membership before removing your only card.");
  }
  await s.paymentMethods.detach(pm.id);
  return { ok: true };
});

/** Membership payments (one-off deal purchases are listed from the orders collection). */
export const listInvoices = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (req) => {
  const uid = requireUser(req);
  const customerId = await existingCustomer(uid);
  if (!customerId) return { invoices: [] };
  const list = await stripe().invoices.list({ customer: customerId, limit: 24 });
  return {
    invoices: list.data.filter((i) => i.status !== "draft").map((i) => ({
      id: i.id, amount: i.amount_paid || i.amount_due, currency: i.currency, status: i.status, created: i.created * 1000,
      description: i.lines.data[0]?.description ?? "Membership", url: i.hosted_invoice_url ?? null,
    })),
  };
});
