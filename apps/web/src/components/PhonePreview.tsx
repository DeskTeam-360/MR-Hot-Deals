"use client";

import { useState } from "react";
import { saving, USAGE_LABEL } from "@/lib/deals";

export type PreviewDeal = {
  title: string; subtitle?: string | null; images: string[]; conditions: string[]; badges: string[];
  price: number; storeName?: string; cooldownDays?: number | null;
  faceValue?: number | null; minSpend?: number | null; usage?: string;
};

/** Approximation of how the deal looks in the mobile app (card + detail screen). */
export function PhonePreview({ deal }: { deal: PreviewDeal }) {
  const [view, setView] = useState<"detail" | "card">("detail");
  const price = deal.price > 0 ? `Buy for $${(deal.price / 100).toFixed(2)}` : "Claim Deal";
  const img = deal.images[0];
  const Photo = ({ className }: { className: string }) =>
    img
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={img} alt="" className={`${className} w-full object-cover`} />
      : <div className={`${className} grid w-full place-items-center bg-brand-50 text-xs text-brand-400`}>No photo</div>;

  return (
    <div className="w-[280px]">
      <div className="mb-2 flex justify-center gap-1 text-xs font-medium">
        {(["detail", "card"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setView(v)}
            className={`rounded-md px-3 py-1 ${view === v ? "bg-brand-600 text-white" : "bg-zinc-100 text-zinc-600"}`}>
            {v === "detail" ? "Deal page" : "List card"}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-[2rem] border-[6px] border-zinc-900 bg-white">
        <div className="bg-brand-600 py-3 text-center text-lg font-black italic text-white">Mr. Hot Deals</div>
        <div className="h-[440px] overflow-y-auto">
          {view === "detail" ? (
            <>
              <Photo className="h-32" />
              <div className="p-3">
                <div className="text-lg font-extrabold leading-tight break-words">{deal.title || "Deal title"}</div>
                {deal.subtitle && <div className="text-xs text-zinc-500">{deal.subtitle}</div>}
                {saving(deal) > 0 && (
                  <div className="mt-1 text-[11px] text-zinc-600">
                    Value ${(deal.faceValue! / 100).toFixed(2)} · Price <b className="text-brand-600">${(deal.price / 100).toFixed(2)}</b> · Save <b className="text-brand-600">${(saving(deal) / 100).toFixed(2)}</b>
                  </div>
                )}
                {((deal.usage && deal.usage !== "any") || !!deal.minSpend) && (
                  <div className="mt-1 text-[11px] text-zinc-500">
                    {[deal.usage && deal.usage !== "any" ? USAGE_LABEL[deal.usage] : null, deal.minSpend ? `Min. spend $${(deal.minSpend / 100).toFixed(2)}` : null].filter(Boolean).join(" · ")}
                  </div>
                )}
                {deal.conditions.length > 0 && (
                  <ul className="mt-2 space-y-1 rounded-xl bg-brand-50 p-2.5 text-[11px]">
                    {deal.conditions.map((c, i) => <li key={i}>✓ {c}</li>)}
                  </ul>
                )}
                <div className="mt-3 rounded-full bg-brand-600 py-2 text-center text-xs font-bold text-white">{price}</div>
                <div className="mt-2 rounded-full border border-brand-600 py-2 text-center text-xs font-bold text-brand-600">Save Deal</div>
              </div>
            </>
          ) : (
            <div className="p-3">
              <div className="mb-2 text-xs font-bold">Available Hot Deals</div>
              <div className="overflow-hidden rounded-xl shadow ring-1 ring-zinc-200">
                <Photo className="h-24" />
                <div className="p-2.5">
                  {deal.storeName && <div className="text-[10px] text-zinc-500">{deal.storeName}</div>}
                  <div className="text-sm font-bold break-words">{deal.title || "Deal title"}</div>
                  {deal.subtitle && <div className="text-[11px] text-zinc-500">{deal.subtitle}</div>}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {deal.badges.map((b, i) => <span key={i} className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] text-brand-600">{b}</span>)}
                  </div>
                  <div className="mt-2 rounded-full bg-brand-600 py-1.5 text-center text-[11px] font-bold text-white">View Deal →</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-zinc-400">Approximate preview</p>
    </div>
  );
}
