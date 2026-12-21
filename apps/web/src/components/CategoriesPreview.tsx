"use client";

import { useState } from "react";
import { PhoneFrame } from "./PhoneFrame";

type PreviewCat = { id: string; name: string; imageUrl?: string | null; gridImageUrl?: string | null; chipColor?: string | null; isActive: boolean };
type Layout = "chips" | "column" | "grid";
const RED = "#DC1F3E";

/** Phone preview of the categories in each Home layout: chips, one wide card per row, or a 2-column grid. */
export function CategoriesPreview({ categories, layout: initial = "column" }: { categories: PreviewCat[]; layout?: Layout }) {
  const [layout, setLayout] = useState<Layout>(initial);
  const visible = categories.filter((c) => c.isActive);
  return (
    <div>
      <div className="mb-2 flex gap-1 rounded-lg bg-zinc-100 p-1 text-sm">
        {(["chips", "column", "grid"] as const).map((l) => (
          <button key={l} type="button" onClick={() => setLayout(l)}
            className={`flex-1 rounded-md px-3 py-1 font-medium capitalize ${layout === l ? "bg-white shadow text-zinc-900" : "text-zinc-500"}`}>{l}</button>
        ))}
      </div>
      <PhoneFrame>
        <div className="text-sm font-semibold">Browse by Category</div>
        {layout === "chips" ? (
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {visible.map((c) => {
              const col = c.chipColor || RED;
              return <span key={c.id} className="shrink-0 rounded-[14px] border bg-white px-4 py-2 text-sm font-bold shadow" style={{ color: col, borderColor: `${col}59` }}>{c.name}</span>;
            })}
          </div>
        ) : (
          <div className={layout === "grid" ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2"}>
            {visible.map((c) => {
              const img = layout === "grid" ? c.gridImageUrl || c.imageUrl : c.imageUrl;
              return (
                <div key={c.id} className={`relative w-full overflow-hidden rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 ${layout === "grid" ? "aspect-[1.35/1]" : "aspect-[2.6/1]"}`}>
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  )}
                  <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/70 to-transparent p-3 text-sm font-bold text-white">{c.name}</div>
                </div>
              );
            })}
          </div>
        )}
        {!visible.length && <div className="rounded-lg bg-zinc-100 px-2 py-4 text-center text-[10px] text-zinc-400">No active categories</div>}
      </PhoneFrame>
    </div>
  );
}
