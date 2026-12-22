"use client";

import { addDoc, collection, doc, orderBy, serverTimestamp, Timestamp, updateDoc } from "firebase/firestore";
import { useState } from "react";
import { Button, ErrorText, Field, Input, Notice, Select, Textarea, useAction } from "./ui";
import { ImageUpload } from "./ImageUpload";
import type { LocationDoc } from "./LocationsManager";
import type { PlanStore } from "./StorePlans";
import { PhonePreview } from "./PhonePreview";
import { Col, type CouponStatus } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { saving } from "@/lib/deals";
import { fromCents, lines, splitList, toCents } from "@/lib/format";
import { notDeleted } from "@/lib/stores";
import { useCollection, useDoc, type WithId } from "@/lib/hooks";

export type CouponDoc = {
  storeId: string; title: string; subtitle?: string | null; images?: string[];
  conditions?: string[]; badges?: string[]; price?: number; currency?: string;
  discountType?: "percent" | "fixed" | "freeItem" | "bogo"; discountValue?: number;
  cooldownDays?: number | null; maxUses?: number | null; oneTimeOnly?: boolean; buyAgain?: boolean; combinable?: boolean;
  allowedWeekdays?: number[]; locationIds?: string[]; categoryIds?: string[];
  newUserOnly?: boolean; memberPlanIds?: string[]; memberPrice?: number | null; nonMembersOnly?: boolean; startAt?: Timestamp | null; endAt?: Timestamp | null;
  quota?: number | null; usedCount?: number; status?: CouponStatus; rejectReason?: string | null;
  faceValue?: number | null; minSpend?: number | null; usage?: "any" | "both" | "dineIn" | "takeout";
  pendingChanges?: Record<string, unknown> | null; hasPendingChanges?: boolean;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const toLocal = (t?: Timestamp | null) => (t ? new Date(t.toMillis() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocal = (v: string) => (v ? Timestamp.fromDate(new Date(v)) : null);

/**
 * Coupon editor.
 * - admin: picks store, saves directly with any status.
 * - merchant: saves draft / submits for review. Edits to a published coupon
 *   are stored in `pendingChanges` and go live only after admin approval.
 */
export function CouponForm({ coupon, storeId, mode, onSaved }: {
  coupon?: WithId<CouponDoc>; storeId?: string; mode: "admin" | "merchant"; onSaved?: () => void;
}) {
  const src = { ...coupon, ...(coupon?.pendingChanges ?? {}) } as Partial<CouponDoc>;
  const [f, setF] = useState({
    storeId: coupon?.storeId ?? storeId ?? "",
    title: src.title ?? "", subtitle: src.subtitle ?? "",
    images: src.images ?? [],
    conditions: (src.conditions ?? []).join("\n"), badges: (src.badges ?? []).join(", "),
    price: fromCents(src.price), currency: src.currency ?? "usd",
    discountType: src.discountType ?? "freeItem", discountValue: String(src.discountValue ?? 0),
    cooldownDays: src.cooldownDays != null ? String(src.cooldownDays) : "",
    maxUses: src.maxUses != null ? String(src.maxUses) : "",
    oneTimeOnly: src.oneTimeOnly ?? false,
    repeat: (src.cooldownDays && !src.oneTimeOnly ? "reuse" : src.buyAgain ? "rebuy" : "once") as "once" | "reuse" | "rebuy",
    combinable: src.combinable ?? false, newUserOnly: src.newUserOnly ?? false,
    allowedWeekdays: src.allowedWeekdays ?? [], locationIds: src.locationIds ?? [], categoryIds: src.categoryIds ?? [], memberPlanIds: src.memberPlanIds ?? [],
    audience: src.nonMembersOnly ? "nonMembers" : src.memberPlanIds?.length ? "members" : "everyone",
    memberPrice: src.memberPrice ? fromCents(src.memberPrice) : "",
    startAt: toLocal(src.startAt), endAt: toLocal(src.endAt),
    quota: src.quota != null ? String(src.quota) : "",
    faceValue: src.faceValue ? fromCents(src.faceValue) : "", minSpend: src.minSpend ? fromCents(src.minSpend) : "",
    usage: src.usage ?? "any",
    status: coupon?.status ?? (mode === "admin" ? "published" : "draft"),
  });
  const isFreeDeal = !(toCents(f.price) > 0);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const toggle = <T,>(k: "allowedWeekdays" | "locationIds" | "categoryIds" | "memberPlanIds", v: T) =>
    setF({ ...f, [k]: (f[k] as T[]).includes(v) ? (f[k] as T[]).filter((x) => x !== v) : [...(f[k] as T[]), v] });

  const { data: stores } = useCollection<{ name: string; canPublish?: boolean }>(mode === "admin" ? Col.stores : null, [orderBy("name")]);
  const { data: locations } = useCollection<LocationDoc>(f.storeId ? `${Col.stores}/${f.storeId}/${Col.locations}` : null, [], [f.storeId]);
  const { data: categories } = useCollection<{ name: string }>(Col.categories, [orderBy("order")]);
  const { data: planStore } = useDoc<PlanStore>(f.storeId ? `${Col.stores}/${f.storeId}` : null);
  const plans = planStore?.plansAllowed ? planStore.plans ?? [] : [];
  const { busy, error, run } = useAction();

  function payload() {
    if (!f.storeId) throw new Error("Pick a store.");
    if (!(toCents(f.faceValue) > 0)) throw new Error("Enter the original value, so the app can show customers how much they save.");
    if (toCents(f.faceValue) < toCents(f.price)) throw new Error("Original value must be at least the price.");
    if (f.repeat === "reuse" && !(Number(f.cooldownDays) > 0)) throw new Error("Enter the cooldown in days for a reusable deal.");
    if (f.repeat === "rebuy" && !(toCents(f.price) > 0)) throw new Error("Buy again works only for paid deals.");
    if (f.repeat === "reuse" && !f.endAt && !f.maxUses) {
      throw new Error("A reusable deal needs an end date or a max number of uses per customer.");
    }
    if (f.audience === "members" && !f.memberPlanIds.length) throw new Error("Pick at least one membership plan.");
    const memberPrice = f.audience === "everyone" && f.memberPrice ? toCents(f.memberPrice) : null;
    if (memberPrice !== null && (memberPrice < 50 || memberPrice >= toCents(f.price))) {
      throw new Error("Member price must be at least $0.50 and lower than the price.");
    }
    return {
      title: f.title.trim(), subtitle: f.subtitle || null, images: f.images,
      conditions: lines(f.conditions), badges: splitList(f.badges),
      price: toCents(f.price), currency: f.currency, discountType: f.discountType, discountValue: Number(f.discountValue || 0),
      cooldownDays: f.repeat === "reuse" && f.cooldownDays ? Number(f.cooldownDays) : null,
      maxUses: f.repeat === "reuse" && f.maxUses ? Number(f.maxUses) : null,
      oneTimeOnly: false, buyAgain: f.repeat === "rebuy", combinable: f.combinable, newUserOnly: f.newUserOnly,
      allowedWeekdays: [...f.allowedWeekdays].sort(), locationIds: f.locationIds, categoryIds: f.categoryIds,
      memberPlanIds: f.audience === "members" ? f.memberPlanIds : [],
      nonMembersOnly: f.audience === "nonMembers", memberPrice,
      startAt: fromLocal(f.startAt), endAt: fromLocal(f.endAt), quota: f.quota ? Number(f.quota) : null,
      faceValue: f.faceValue ? toCents(f.faceValue) : null, minSpend: f.minSpend ? toCents(f.minSpend) : null, usage: f.usage,
    };
  }

  async function save(submit: boolean) {
    const db = fb().db;
    const data = payload();
    if (mode === "admin") {
      if (f.status === "published" && !stores.find((s) => s.id === f.storeId)?.canPublish) {
        throw new Error("This store is not allowed to publish yet. Enable publishing on the store page, or save as draft.");
      }
      const full = { ...data, storeId: f.storeId, status: f.status, updatedAt: serverTimestamp() };
      if (coupon) await updateDoc(doc(db, Col.coupons, coupon.id), { ...full, pendingChanges: null, hasPendingChanges: false });
      else await addDoc(collection(db, Col.coupons), { ...full, usedCount: 0, createdBy: fb().auth.currentUser?.uid, createdAt: serverTimestamp() });
    } else if (coupon?.status === "published") {
      await updateDoc(doc(db, Col.coupons, coupon.id), { pendingChanges: data, hasPendingChanges: true });
    } else {
      const status = submit ? "pendingReview" : "draft";
      if (coupon) await updateDoc(doc(db, Col.coupons, coupon.id), { ...data, storeId: f.storeId, status, usedCount: coupon.usedCount ?? 0, updatedAt: serverTimestamp() });
      else await addDoc(collection(db, Col.coupons), { ...data, storeId: f.storeId, status, usedCount: 0, createdBy: fb().auth.currentUser?.uid, createdAt: serverTimestamp() });
    }
    onSaved?.();
  }

  const published = coupon?.status === "published";
  return (
    <div className="flex flex-col xl:flex-row gap-8">
    <div className="xl:order-2 shrink-0 self-center xl:self-start xl:sticky xl:top-6">
      <PhonePreview deal={{
        title: f.title, subtitle: f.subtitle, images: f.images, conditions: lines(f.conditions), badges: splitList(f.badges),
        price: toCents(f.price), storeName: stores.find((s) => s.id === f.storeId)?.name,
        faceValue: f.faceValue ? toCents(f.faceValue) : null, minSpend: f.minSpend ? toCents(f.minSpend) : null, usage: f.usage,
      }} />
    </div>
    <form className="grid flex-1 content-start md:grid-cols-2 gap-x-6 gap-y-5" onSubmit={(e) => { e.preventDefault(); run(() => save(true)); }}>
      {mode === "merchant" && published && (
        <div className="md:col-span-2"><Notice>
          This deal is live. Your changes will be sent for review; the current version stays live until approved.
        </Notice></div>
      )}
      {coupon?.status === "rejected" && coupon.rejectReason && (
        <div className="md:col-span-2"><Notice tone="red">Rejected: {coupon.rejectReason}</Notice></div>
      )}
      <details className="md:col-span-2 rounded-xl border border-brand-100 bg-brand-50/60 p-4 text-sm text-zinc-700 [&_b]:text-zinc-900" open={!coupon}>
        <summary className="cursor-pointer font-semibold text-brand-700">How a deal works (read this first)</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5">
          <li>The customer finds the deal in the app and gets it (paid deals are charged by card). It goes to <b>My Deals</b>.</li>
          <li>At your store they tap <b>Redeem Now</b> and show a QR code. Your staff scans it in the MHD Merchant app, and the discount is given at the till.</li>
          <li>With a <b>cooldown</b> they can use it again after that many days; without one it is used once.</li>
        </ol>
        <p className="mt-3"><b>Example:</b> Title “Save $8 on 4 Half Pints”, Price $0, Original value $8, Cooldown 7, Max uses 4 → free to get, once a week, up to 4 times per customer.</p>
        <p className="mt-1 text-xs text-zinc-500">Only Title and Original value are required. Everything else has a sensible default, shown under each field.</p>
      </details>
      {mode === "admin" && (
        <>
          <Field label="Store">
            <Select required value={f.storeId} onChange={set("storeId")}>
              <option value="">— select —</option>
              {notDeleted(stores).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={f.status} onChange={set("status")}>
              {["draft", "pendingReview", "published", "paused", "rejected", "ended"].map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
        </>
      )}
      <div className="md:col-span-2 mt-2 border-t border-zinc-200 pt-5"><h3 className="font-semibold text-zinc-900">1. What the customer sees</h3><p className="text-xs text-zinc-500">The card and deal page in the app.</p></div>
      <Field label="Title" hint="The offer itself, short and specific. Shown big on the card."><Input required value={f.title} onChange={set("title")} placeholder="Save $8 on 4 Half Pints" /></Field>
      <Field label="Subtitle" hint="Optional. One line of extra detail under the title."><Input value={f.subtitle} onChange={set("subtitle")} placeholder="Mix and match any 4 single-serving pints" /></Field>
      <Field label="Conditions" hint="Optional. One rule per line, e.g. “Not valid on holidays”. The repeat limit and “not combinable” are added by the app from the fields below, so you don’t need to write them."><Textarea rows={5} value={f.conditions} onChange={set("conditions")} /></Field>
      <div className="space-y-3">
        <Field label="Badges" hint="Optional. Short tags on the photo, comma separated, e.g. Monday Only, Kids Eat Free."><Input value={f.badges} onChange={set("badges")} /></Field>
        <Field label="Images"><ImageUpload spec="deal" folder={`stores/${f.storeId || "unassigned"}/coupons`} multiple value={f.images} onChange={(v) => setF({ ...f, images: v })} /></Field>
      </div>
      <div className="md:col-span-2 mt-2 border-t border-zinc-200 pt-5"><h3 className="font-semibold text-zinc-900">2. Price and savings</h3><p className="text-xs text-zinc-500">What the customer pays in the app, and what they save.</p></div>
      <Field label="Price (USD)" hint="What the customer pays in the app to get the deal. 0 = free to get."><Input type="number" min="0" step="0.01" value={f.price} onChange={set("price")} /></Field>
      <Field label="Original value (USD)" hint={f.faceValue && toCents(f.faceValue) > toCents(f.price)
        ? `Customer saves $${(saving({ price: toCents(f.price), faceValue: toCents(f.faceValue) }) / 100).toFixed(2)}` : "Required. What the customer would normally pay; used to work out their savings"}>
        <Input required type="number" min="0.01" step="0.01" value={f.faceValue} onChange={set("faceValue")} placeholder="25.00" />
      </Field>
      <Field label="Minimum spend (USD)" hint="Optional. Bill the customer must reach for the deal to apply. Empty = no minimum."><Input type="number" min="0" step="0.01" value={f.minSpend} onChange={set("minSpend")} /></Field>
      <Field label="How it can be used" hint="Where the deal can be used at your store.">
        <Select value={f.usage} onChange={set("usage")}>
          <option value="any">Any use</option><option value="both">Dine-in or takeout</option>
          <option value="dineIn">Dine-in only</option><option value="takeout">Takeout only</option>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Discount type">
          <Select value={f.discountType} onChange={set("discountType")}>
            <option value="freeItem">Free item</option><option value="percent">Percent off</option>
            <option value="fixed">Fixed amount off</option><option value="bogo">Buy one get one</option>
          </Select>
        </Field>
        <Field label={f.discountType === "percent" ? "Discount value (%)" : f.discountType === "fixed" ? "Discount value ($)" : "Discount value"}
          hint={f.discountType === "percent" ? "Percent taken off, e.g. 20 for 20% off." : f.discountType === "fixed" ? "Dollars taken off, e.g. 12.50. Shown for reference; the savings line in the app comes from Original value minus Price." : "Not used for this discount type. Leave at 0."}>
          <Input type="number" min="0" step={f.discountType === "fixed" ? "0.01" : "1"} value={f.discountValue} onChange={set("discountValue")} />
        </Field>
      </div>
      <div className="md:col-span-2 mt-2 border-t border-zinc-200 pt-5"><h3 className="font-semibold text-zinc-900">3. Using the deal again</h3><p className="text-xs text-zinc-500">What happens after a customer uses it, and how many can get it.</p></div>
      <Field group label="After a customer uses it">
        <div className="space-y-2">
          {([
            ["once", "Use once", "Customer uses it one time."],
            ["reuse", "Use again after a cooldown", "The same coupon works again, e.g. every 7 days."],
            ["rebuy", "Buy again to use again", isFreeDeal ? "Paid deals only." : "After using it, they buy a new one."],
          ] as const).map(([v, l, d]) => {
            const off = v === "rebuy" && isFreeDeal;
            return (
              <label key={v} className={`flex items-start gap-2 rounded-md border p-2.5 text-sm ${f.repeat === v ? "border-zinc-900 bg-zinc-50" : "border-zinc-200"} ${off ? "opacity-50" : "cursor-pointer"}`}>
                <input type="radio" name="repeat" className="mt-0.5" disabled={off} checked={f.repeat === v} onChange={() => setF({ ...f, repeat: v })} />
                <span><span className="font-medium text-zinc-900">{l}</span><span className="block text-xs text-zinc-500">{d}</span></span>
              </label>
            );
          })}
        </div>
      </Field>
      <div className="space-y-4">
        {f.repeat === "reuse" && <Field label="Cooldown (days)" hint="Days before the same customer can use it again, e.g. 7 = once a week."><Input type="number" min="1" value={f.cooldownDays} onChange={set("cooldownDays")} /></Field>}
        {f.repeat === "reuse" && <Field label="Max uses per customer" hint="e.g. 4 = once a week for a month. Needed unless the deal has an end date."><Input type="number" min="1" value={f.maxUses} onChange={set("maxUses")} /></Field>}
        <Field label="Total quota" hint="How many customers in total can get it, e.g. 100 for the first 100. Empty = unlimited."><Input type="number" min="1" value={f.quota} onChange={set("quota")} /></Field>
      </div>
      <Field group label="Options" hint="Combinable: can be used with other offers. New users only: just for people new to Mr. Hot Deals.">
        <div className="flex flex-wrap gap-4 text-sm">
          {(["combinable", "newUserOnly"] as const).map((k) => (
            <label key={k} className="flex items-center gap-1">
              <input type="checkbox" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
              {{ combinable: "Combinable with other offers", newUserOnly: "New users only" }[k]}
            </label>
          ))}
        </div>
      </Field>
      <div className="md:col-span-2 mt-2 border-t border-zinc-200 pt-5"><h3 className="font-semibold text-zinc-900">4. When</h3><p className="text-xs text-zinc-500">Leave empty to start now and run until you end it.</p></div>
      <Field label="Starts" hint="Empty = as soon as it is approved."><Input type="datetime-local" value={f.startAt} onChange={set("startAt")} /></Field>
      <Field label="Ends" hint="Empty = no end date. After this the deal leaves the app and unused copies expire."><Input type="datetime-local" value={f.endAt} onChange={set("endAt")} /></Field>
      <Field group label="Valid weekdays" hint="Days of the week it can be redeemed. None selected = every day.">
        <div className="flex flex-wrap gap-3">
          {WEEKDAYS.map((d, i) => (
            <label key={d} className="text-sm flex items-center gap-1">
              <input type="checkbox" checked={f.allowedWeekdays.includes(i + 1)} onChange={() => toggle("allowedWeekdays", i + 1)} />{d}
            </label>
          ))}
        </div>
      </Field>
      <div className="md:col-span-2 mt-2 border-t border-zinc-200 pt-5"><h3 className="font-semibold text-zinc-900">5. Who and where</h3><p className="text-xs text-zinc-500">Who can get it, at which locations, and where it is listed.</p></div>
      {(plans.length > 0 || f.audience !== "everyone" || f.memberPrice) && (
        <>
          <Field label="Who can get this deal" hint="Members are customers on one of your membership plans.">
            <Select value={f.audience} onChange={set("audience")}>
              <option value="everyone">Everyone</option>
              <option value="members">Members only</option>
              <option value="nonMembers">Non-members only</option>
            </Select>
          </Field>
          {f.audience === "everyone" && (
            <Field label="Member price (USD)" hint="Optional. Members pay this instead of the price.">
              <Input type="number" min="0.5" step="0.01" value={f.memberPrice} onChange={set("memberPrice")} />
            </Field>
          )}
          {f.audience === "members" && (
            <Field group label="Which plans" hint="Members of the ticked plans">
              <div className="flex flex-wrap gap-3">
                {plans.map((p) => (
                  <label key={p.id} className="text-sm flex items-center gap-1">
                    <input type="checkbox" checked={f.memberPlanIds.includes(p.id!)} onChange={() => toggle("memberPlanIds", p.id!)} />{p.name}
                  </label>
                ))}
              </div>
            </Field>
          )}
        </>
      )}
      <Field group label="Participating locations" hint="None selected = all locations">
        <div className="flex flex-col gap-1">
          {locations.map((l) => (
            <label key={l.id} className="text-sm flex items-center gap-1">
              <input type="checkbox" checked={f.locationIds.includes(l.id)} onChange={() => toggle("locationIds", l.id)} />
              {l.label ?? l.address}, {l.city}
            </label>
          ))}
          {!locations.length && <span className="text-xs text-zinc-500">No locations yet.</span>}
        </div>
      </Field>
      <Field group label="Categories" hint="Where customers find it when they browse. Pick one or two.">
        <div className="flex flex-wrap gap-3">
          {categories.map((c) => (
            <label key={c.id} className="text-sm flex items-center gap-1">
              <input type="checkbox" checked={f.categoryIds.includes(c.id)} onChange={() => toggle("categoryIds", c.id)} />{c.name}
            </label>
          ))}
        </div>
      </Field>
      <div className="md:col-span-2 flex flex-wrap items-center gap-2">
        {mode === "admin" ? (
          <Button disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
        ) : published ? (
          <Button disabled={busy}>Submit changes for review</Button>
        ) : (
          <>
            <Button disabled={busy}>Submit for review</Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => run(() => save(false))}>Save draft</Button>
          </>
        )}
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
    </div>
  );
}
