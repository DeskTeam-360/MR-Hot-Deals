"use client";

import { orderBy } from "firebase/firestore";
import { PhoneFrame } from "./PhoneFrame";
import { Col } from "@/lib/collections";
import { useCollection } from "@/lib/hooks";

type Section = { id: string; type: "banner" | "categories" | "campaign" | "featured" | "nearby"; title: string; enabled: boolean; campaignId?: string; couponIds?: string[]; imageUrl?: string; slides?: { imageUrl: string }[]; subtitle?: string; layout?: "grid" | "column" | "chips" };
export type PreviewCoupon = { id: string; title: string; storeId: string; images?: string[] };
export type PreviewCampaign = { id: string; bannerUrl?: string | null; couponIds?: string[] };

function Photo({ src, className }: { src?: string | null; className: string }) {
  return src
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={src} alt="" className={`${className} object-cover`} />
    : <div className={`${className} bg-zinc-100`} />;
}

/** Phone preview of the app Home, filled with the real campaigns and published deals. */
export function HomePreview({ sections, coupons, campaigns }: { sections: Section[]; coupons: PreviewCoupon[]; campaigns: PreviewCampaign[] }) {
  const { data: stores } = useCollection<{ name: string; logoUrl?: string | null }>(Col.stores);
  const { data: categories } = useCollection<{ name: string; isActive?: boolean }>(Col.categories, [orderBy("order")]);
  const store = (id: string) => stores.find((s) => s.id === id);
  const byIds = (ids: string[] = []) => ids.map((id) => coupons.find((c) => c.id === id)).filter((c): c is PreviewCoupon => !!c);
  const empty = (text: string) => <div className="rounded-lg bg-zinc-100 px-2 py-4 text-center text-[10px] text-zinc-400">{text}</div>;

  const row = (list: PreviewCoupon[]) => (
    <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
      {list.map((c) => (
        <div key={c.id} className="w-40 shrink-0 overflow-hidden rounded-lg ring-1 ring-zinc-200">
          <Photo src={c.images?.[0]} className="h-24 w-full" />
          <div className="p-1.5">
            <div className="truncate text-xs font-bold">{c.title}</div>
            <div className="truncate text-[11px] text-zinc-500">{store(c.storeId)?.name}</div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <PhoneFrame header={<div className="mt-2 rounded-full bg-white px-3 py-1.5 text-xs text-zinc-400">Search Places</div>}>
        {sections.filter((s) => s.enabled).map((s) => {
          const campaign = s.type === "campaign" ? campaigns.find((c) => c.id === s.campaignId) : undefined;
          return (
            <div key={s.id}>
              {s.type !== "banner" && <div className="mb-2"><div className="text-sm font-semibold">{s.title}</div>{s.subtitle && <div className="text-[11px] text-zinc-500">{s.subtitle}</div>}</div>}
              {s.type === "banner" && ((s.slides?.[0]?.imageUrl ?? s.imageUrl) ? <Photo src={(s.slides?.[0]?.imageUrl ?? s.imageUrl)!} className="aspect-[3/1] w-full rounded-lg" /> : empty("Upload a banner image"))}
              {s.type === "campaign" && (!campaign ? empty("Select a campaign") : (
                <div className="space-y-1.5">
                  {campaign.bannerUrl && <Photo src={campaign.bannerUrl} className="aspect-[3/1] w-full rounded-lg" />}
                  {byIds(campaign.couponIds).length ? row(byIds(campaign.couponIds)) : empty("This campaign has no live deals")}
                </div>
              ))}
              {s.type === "featured" && (byIds(s.couponIds).length ? row(byIds(s.couponIds)) : empty("Select deals"))}
              {s.type === "categories" && (
                (s.layout ?? "grid") === "chips" ? (
                  <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
                    {categories.filter((c) => c.isActive !== false).map((c) => (
                      <div key={c.id} className="shrink-0 rounded-lg bg-brand-50 px-3 py-2.5 text-xs font-semibold text-brand-700">{c.name}</div>
                    ))}
                  </div>
                ) : (
                  <div className={s.layout === "column" ? "flex flex-col gap-2" : "grid grid-cols-2 gap-2"}>
                    {categories.filter((c) => c.isActive !== false).map((c) => (
                      <div key={c.id} className={`rounded-lg bg-zinc-800 px-3 text-xs font-bold text-white flex items-end pb-2 ${s.layout === "column" ? "h-12" : "h-16"}`}>{c.name}</div>
                    ))}
                  </div>
                )
              )}
              {s.type === "nearby" && (coupons.length ? (
                <div className="grid grid-cols-2 gap-2">
                  {coupons.slice(0, 4).map((c) => (
                    <div key={c.id} className="overflow-hidden rounded-lg ring-1 ring-zinc-200">
                      <Photo src={c.images?.[0] ?? store(c.storeId)?.logoUrl} className="h-24 w-full" />
                      <div className="p-1.5">
                        <div className="truncate text-xs font-bold">{store(c.storeId)?.name}</div>
                        <div className="truncate text-[11px] text-zinc-500">{c.title}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : empty("No published deals yet"))}
            </div>
          );
        })}
    </PhoneFrame>
  );
}
