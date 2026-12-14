"use client";

/* eslint-disable @next/next/no-img-element */
import { where } from "firebase/firestore";
import { PhoneFrame } from "@/components/PhoneFrame";
import { Col } from "@/lib/collections";
import { useCollection } from "@/lib/hooks";

export type PreviewSection = {
  id: string; type: string; title?: string; enabled?: boolean; startAt?: string; endAt?: string;
  text?: string; couponIds?: string[]; images?: string[]; imageUrl?: string;
};
export type PreviewStore = { name?: string; logoUrl?: string; coverImages?: string[]; tags?: string[] };
type Deal = { title: string; status?: string };
type Location = { label?: string; address?: string; city?: string };

/** Same rule as the app: fixed sections always show, the others only while live. */
function live(s: PreviewSection) {
  if (s.type === "locations" || s.type === "deals") return true;
  if (s.enabled === false) return false;
  const now = Date.now();
  if (s.startAt && new Date(s.startAt).getTime() > now) return false;
  return !(s.endAt && new Date(s.endAt).getTime() <= now);
}

/** The buyer app's store page, drawn from the unsaved layout. */
export function StorePagePreview({ storeId, store, sections }: { storeId: string; store: PreviewStore; sections: PreviewSection[] }) {
  const { data: coupons } = useCollection<Deal>(Col.coupons, [where("storeId", "==", storeId)], [storeId]);
  const { data: locations } = useCollection<Location>(`${Col.stores}/${storeId}/locations`);
  const deals = coupons.filter((c) => c.status === "published");
  const heading = (t: string) => <h3 className="mb-2 text-base font-extrabold text-zinc-900">{t}</h3>;
  const card = (key: string, title: string, sub?: string) => (
    <div key={key} className="mb-2 rounded-xl border border-zinc-200 p-3">
      <div className="text-sm font-bold text-zinc-900">{title}</div>
      {sub && <div className="text-xs text-zinc-500">{sub}</div>}
    </div>
  );

  const body = (s: PreviewSection) => {
    const title = s.title?.trim();
    if (s.type === "locations") {
      return <>{heading("Locations")}{locations.length ? card("first", locations[0].label ?? locations[0].address ?? "Location", [locations[0].address, locations[0].city].filter(Boolean).join(", ")) : <p className="text-xs text-zinc-500">No locations yet.</p>}
        {locations.length > 1 && <p className="text-xs font-semibold text-brand-600">View all {locations.length} locations</p>}</>;
    }
    if (s.type === "deals") {
      return <>{heading(`Available Hot Deals (${deals.length})`)}{deals.length ? deals.map((d) => card(d.id, d.title)) : <p className="text-xs text-zinc-500">No deals right now. Check back soon.</p>}</>;
    }
    if (s.type === "about") return s.text?.trim() ? <>{heading(title || "About us")}<p className="whitespace-pre-line text-sm text-zinc-700">{s.text}</p></> : null;
    if (s.type === "featured") {
      const picked = deals.filter((d) => s.couponIds?.includes(d.id));
      return picked.length ? <>{heading(title || "Featured deals")}{picked.map((d) => card(d.id, d.title))}</> : null;
    }
    if (s.type === "gallery") {
      return s.images?.length ? <>{heading(title || "Photo gallery")}<div className="flex gap-2 overflow-x-auto">{s.images.map((u) => <img key={u} src={u} alt="" className="h-24 w-32 rounded-lg object-cover" />)}</div></> : null;
    }
    return s.imageUrl ? <>{title ? heading(title) : null}<img src={s.imageUrl} alt="" className="w-full rounded-xl" /></> : null;
  };

  return (
    <PhoneFrame>
      {store.coverImages?.[0]
        ? <img src={store.coverImages[0]} alt="" className="h-32 w-full rounded-xl object-cover" />
        : <div className="h-32 w-full rounded-xl bg-zinc-100" />}
      <div className="flex items-center gap-3">
        {store.logoUrl ? <img src={store.logoUrl} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <div className="h-14 w-14 rounded-lg bg-zinc-100" />}
        <div>
          <div className="text-lg font-extrabold text-zinc-900">{store.name}</div>
          <div className="text-xs text-zinc-500">{store.tags?.join(" • ")}</div>
        </div>
      </div>
      {sections.filter(live).map((s) => <div key={s.id}>{body(s)}</div>)}
    </PhoneFrame>
  );
}
