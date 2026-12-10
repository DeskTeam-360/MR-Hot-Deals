"use client";

import { addDoc, collection, doc, orderBy, serverTimestamp, updateDoc } from "firebase/firestore";
import { useState } from "react";
import { Button, ErrorText, Field, Input, Select, useAction } from "./ui";
import { ImageUpload } from "./ImageUpload";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { splitList } from "@/lib/format";
import { useCollection, type WithId } from "@/lib/hooks";

export type StoreDoc = {
  name: string; ownerUid?: string; logoUrl?: string | null; coverImages?: string[];
  categoryIds?: string[]; tags?: string[]; phone?: string | null; website?: string | null;
  menuUrl?: string | null; instagram?: string | null; commissionRate?: number;
  status?: "pending" | "approved" | "suspended" | "deleted"; timeZone?: string; balance?: number; canPublish?: boolean;
  premium?: boolean; mapIcon?: string | null; mapLabel?: string | null; links?: StoreLink[];
};

export type StoreLink = { icon: string; label?: string; value: string };

/** Buttons a store can show under its name. Keys match the mobile app. [key, name, placeholder] */
export const LINK_TYPES: [string, string, string][] = [
  ["call", "Call", "+1 555 123 4567"], ["website", "Website", "example.com"], ["menu", "View Menu", "example.com/menu"],
  ["instagram", "Instagram", "instagram.com/yourstore"], ["tiktok", "TikTok", "tiktok.com/@yourstore"],
  ["facebook", "Facebook", "facebook.com/yourstore"], ["whatsapp", "WhatsApp", "+1 555 123 4567"],
  ["youtube", "YouTube", "youtube.com/@yourstore"], ["email", "Email", "hello@example.com"],
  ["order", "Order online", "example.com/order"], ["reserve", "Reserve", "example.com/reserve"], ["directions", "Directions", "maps link"],
];

/** Existing stores keep their old phone / website / menu / instagram as buttons. */
function startingLinks(s?: StoreDoc): StoreLink[] {
  if (s?.links) return s.links;
  return ([["call", s?.phone], ["website", s?.website], ["menu", s?.menuUrl], ["instagram", s?.instagram]] as [string, string | null | undefined][])
    .filter(([, v]) => !!v).map(([icon, value]) => ({ icon, value: value! }));
}

/** Special map markers an admin can give a store. Keys match the mobile app. */
export const MAP_ICONS: [string, string][] = [
  ["", "Default pin (M)"], ["logo", "Store logo"], ["letter", "Letters"], ["food", "Restaurant"], ["cafe", "Cafe"], ["bar", "Bar"], ["shopping", "Shopping"],
  ["beauty", "Beauty & spa"], ["fitness", "Fitness"], ["fun", "Entertainment"], ["star", "Star"],
];

/** Store profile form. `admin` unlocks status & commission fields. */
export function StoreForm({ store, admin, onSaved }: { store?: WithId<StoreDoc>; admin?: boolean; onSaved?: (id: string) => void }) {
  const { data: categories } = useCollection<{ name: string }>(Col.categories, [orderBy("order")]);
  const [f, setF] = useState({
    name: store?.name ?? "",
    logoUrl: store?.logoUrl ? [store.logoUrl] : [],
    coverImages: store?.coverImages ?? [],
    categoryIds: store?.categoryIds ?? [],
    tags: (store?.tags ?? []).join(", "),
    links: startingLinks(store),
    commissionRate: String((store?.commissionRate ?? 0.15) * 100),
    status: store?.status ?? "approved",
    timeZone: store?.timeZone ?? "America/Los_Angeles",
    premium: store?.premium ?? false, mapIcon: store?.mapIcon ?? "", mapLabel: store?.mapLabel ?? "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const { busy, error, run } = useAction();
  const folder = `stores/${store?.id ?? "new"}`;

  async function save() {
    const links = f.links.map((l) => ({ icon: l.icon, value: l.value.trim(), ...(l.label?.trim() && { label: l.label.trim() }) })).filter((l) => l.value);
    const first = (icon: string) => links.find((l) => l.icon === icon)?.value ?? null; // keeps the older fields in step
    const data: Record<string, unknown> = {
      name: f.name.trim(), logoUrl: f.logoUrl[0] ?? null, coverImages: f.coverImages,
      categoryIds: f.categoryIds, tags: splitList(f.tags),
      links, phone: first("call"), website: first("website"), menuUrl: first("menu"), instagram: first("instagram"),
      timeZone: f.timeZone, updatedAt: serverTimestamp(),
    };
    if (admin) Object.assign(data, { commissionRate: Number(f.commissionRate) / 100, premium: f.premium, mapIcon: f.mapIcon || null, mapLabel: f.mapIcon === "letter" ? f.mapLabel.trim().slice(0, 2) || null : null, ...(!store && { status: f.status }) });
    if (store) {
      await updateDoc(doc(fb().db, Col.stores, store.id), data);
      onSaved?.(store.id);
    } else {
      const r = await addDoc(collection(fb().db, Col.stores), { ...data, ownerUid: "", balance: 0, canPublish: false, createdAt: serverTimestamp() });
      onSaved?.(r.id);
    }
  }

  return (
    <form className="grid md:grid-cols-2 gap-x-6 gap-y-5" onSubmit={(e) => { e.preventDefault(); run(save); }}>
      <Field label="Store name"><Input required value={f.name} onChange={set("name")} /></Field>
      <Field label="Tags" hint="Comma separated, e.g. Sushi, Happy Hour"><Input value={f.tags} onChange={set("tags")} /></Field>
      <div className="md:col-span-2">
        <Field group label="Action buttons" hint="Shown under your store name in the app. Pick an icon, then add the link or number. The label is optional.">
          <div className="space-y-2">
            {f.links.map((l, i) => {
              const upd = (p: Partial<StoreLink>) => setF({ ...f, links: f.links.map((x, j) => (j === i ? { ...x, ...p } : x)) });
              return (
                <div key={i} className="grid gap-2 md:grid-cols-[170px_1fr_160px_auto]">
                  <Select value={l.icon} onChange={(e) => upd({ icon: e.target.value })}>{LINK_TYPES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</Select>
                  <Input value={l.value} onChange={(e) => upd({ value: e.target.value })} placeholder={LINK_TYPES.find(([k]) => k === l.icon)?.[2]} />
                  <Input value={l.label ?? ""} onChange={(e) => upd({ label: e.target.value })} placeholder="Label (optional)" maxLength={14} />
                  <Button type="button" variant="secondary" onClick={() => setF({ ...f, links: f.links.filter((_, j) => j !== i) })}>Remove</Button>
                </div>
              );
            })}
            {f.links.length < 8 && <Button type="button" variant="secondary" onClick={() => setF({ ...f, links: [...f.links, { icon: "website", value: "" }] })}>Add button</Button>}
          </div>
        </Field>
      </div>
      <Field label="Time zone" hint="Used for weekday rules (e.g. Monday only)"><Input value={f.timeZone} onChange={set("timeZone")} /></Field>
      {admin && (
        <>
          <Field label="Premium" hint="Shows a Premium badge on the store in the app">
            <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={f.premium} onChange={(e) => setF({ ...f, premium: e.target.checked })} /> Premium store</label>
          </Field>
          <Field label="Map pin" hint="What the store's pin shows on the app map. Default is the brand M">
            <Select value={f.mapIcon} onChange={set("mapIcon")}>{MAP_ICONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</Select>
          </Field>
          {f.mapIcon === "letter" && (
            <Field label="Pin letters" hint="1 or 2 characters. Empty = first letter of the store name">
              <Input maxLength={2} value={f.mapLabel} onChange={set("mapLabel")} placeholder="FH" />
            </Field>
          )}
          <Field label="Commission %"><Input type="number" min="0" max="100" step="0.1" value={f.commissionRate} onChange={set("commissionRate")} /></Field>
          {!store && (
            <Field label="Status">
              <Select value={f.status} onChange={set("status")}>
                <option value="approved">Published</option><option value="suspended">Unpublished</option>
              </Select>
            </Field>
          )}
        </>
      )}
      <Field group label="Categories">
        <div className="flex flex-wrap gap-3">
          {categories.map((c) => (
            <label key={c.id} className="text-sm flex items-center gap-1">
              <input type="checkbox" checked={f.categoryIds.includes(c.id)}
                onChange={(e) => setF({ ...f, categoryIds: e.target.checked ? [...f.categoryIds, c.id] : f.categoryIds.filter((x) => x !== c.id) })} />
              {c.name}
            </label>
          ))}
        </div>
      </Field>
      <Field label="Logo"><ImageUpload spec="logo" folder={folder} value={f.logoUrl} onChange={(v) => setF({ ...f, logoUrl: v })} /></Field>
      <Field label="Cover images"><ImageUpload spec="cover" folder={folder} multiple value={f.coverImages} onChange={(v) => setF({ ...f, coverImages: v })} /></Field>
      <div className="md:col-span-2 flex items-center gap-3">
        <Button disabled={busy}>{busy ? "Saving…" : store ? "Save changes" : "Create store"}</Button>
        <ErrorText>{error}</ErrorText>
      </div>
    </form>
  );
}
