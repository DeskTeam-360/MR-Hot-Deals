import { PhoneFrame } from "./PhoneFrame";

/** Phone preview of the app's Categories screen: a 2-column grid or one full-width card per row. */
export function CategoriesPreview({ categories, layout = "column" }: { categories: { id: string; name: string; imageUrl?: string | null; isActive: boolean }[]; layout?: "grid" | "column" }) {
  const visible = categories.filter((c) => c.isActive);
  return (
    <PhoneFrame>
        <div className="text-sm font-semibold">Categories</div>
        <div className={layout === "grid" ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2"}>
        {visible.map((c) => (
          <div key={c.id} className={`relative w-full overflow-hidden rounded-xl bg-zinc-800 ${layout === "grid" ? "aspect-[4/3]" : "aspect-[3/1]"}`}>
            {c.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.imageUrl} alt="" className="h-full w-full object-cover" />
            )}
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/70 to-transparent p-3 text-base font-bold text-white">{c.name}</div>
          </div>
        ))}
        </div>
        {!visible.length && <div className="rounded-lg bg-zinc-100 px-2 py-4 text-center text-[10px] text-zinc-400">No active categories</div>}
    </PhoneFrame>
  );
}
