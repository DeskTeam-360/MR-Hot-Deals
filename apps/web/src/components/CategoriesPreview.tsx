/** Phone preview of the app's Categories screen: one full-width card per row. */
export function CategoriesPreview({ categories }: { categories: { id: string; name: string; imageUrl?: string | null; isActive: boolean }[] }) {
  const visible = categories.filter((c) => c.isActive);
  return (
    <div className="w-[340px] max-w-full overflow-hidden rounded-[2.5rem] border-[8px] border-zinc-900 bg-white">
      <div className="bg-brand-600 p-4 text-white">
        <div className="text-2xl font-black italic">Mr. Hot Deals</div>
      </div>
      <div className="h-[520px] space-y-3 overflow-y-auto p-4 [scrollbar-width:none]">
        <div className="text-sm font-semibold">Categories</div>
        {visible.map((c) => (
          <div key={c.id} className="relative aspect-[3/1] w-full overflow-hidden rounded-xl bg-zinc-800">
            {c.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={c.imageUrl} alt="" className="h-full w-full object-cover" />
            )}
            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/70 to-transparent p-3 text-base font-bold text-white">{c.name}</div>
          </div>
        ))}
        {!visible.length && <div className="rounded-lg bg-zinc-100 px-2 py-4 text-center text-[10px] text-zinc-400">No active categories</div>}
      </div>
    </div>
  );
}
