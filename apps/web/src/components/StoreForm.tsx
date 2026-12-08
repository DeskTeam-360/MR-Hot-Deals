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
};

/** Store profile form. `admin` unlocks status & commission fields. */
export function StoreForm({ store, admin, onSaved }: { store?: WithId<StoreDoc>; admin?: boolean; onSaved?: (id: string) => void }) {
  const { data: categories } = useCollection<{ name: string }>(Col.categories, [orderBy("order")]);
  const [f, setF] = useState({
    name: store?.name ?? "",
    logoUrl: store?.logoUrl ? [store.logoUrl] : [],
    coverImages: store?.coverImages ?? [],
    categoryIds: store?.categoryIds ?? [],
    tags: (store?.tags ?? []).join(", "),
    phone: store?.phone ?? "", website: store?.website ?? "", menuUrl: store?.menuUrl ?? "", instagram: store?.instagram ?? "",
    commissionRate: String((store?.commissionRate ?? 0.15) * 100),
    status: store?.status ?? "approved",
    timeZone: store?.timeZone ?? "America/Los_Angeles",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const { busy, error, run } = useAction();
  const folder = `stores/${store?.id ?? "new"}`;

  async function save() {
    const data: Record<string, unknown> = {
      name: f.name.trim(), logoUrl: f.logoUrl[0] ?? null, coverImages: f.coverImages,
      categoryIds: f.categoryIds, tags: splitList(f.tags),
      phone: f.phone || null, website: f.website || null, menuUrl: f.menuUrl || null, instagram: f.instagram || null,
      timeZone: f.timeZone, updatedAt: serverTimestamp(),
    };
    if (admin) Object.assign(data, { commissionRate: Number(f.commissionRate) / 100, ...(!store && { status: f.status }) });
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
      <Field label="Phone"><Input value={f.phone} onChange={set("phone")} /></Field>
      <Field label="Website"><Input type="url" value={f.website} onChange={set("website")} /></Field>
      <Field label="Menu URL"><Input type="url" value={f.menuUrl} onChange={set("menuUrl")} /></Field>
      <Field label="Instagram URL"><Input type="url" value={f.instagram} onChange={set("instagram")} /></Field>
      <Field label="Time zone" hint="Used for weekday rules (e.g. Monday only)"><Input value={f.timeZone} onChange={set("timeZone")} /></Field>
      {admin && (
        <>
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
