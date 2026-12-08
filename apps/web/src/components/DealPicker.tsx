"use client";

import { useState } from "react";
import { Input } from "./ui";
import { Col } from "@/lib/collections";
import { isDeleted } from "@/lib/stores";
import { useCollection } from "@/lib/hooks";

/** Searchable multi-select of deals, showing which store each one belongs to. */
export function DealPicker({ label, deals, value, onChange }: {
  label: string; deals: { id: string; title: string; storeId: string }[]; value: string[]; onChange: (ids: string[]) => void;
}) {
  const { data: stores } = useCollection<{ name: string; status?: string }>(Col.stores);
  const [q, setQ] = useState("");
  const store = (id: string) => stores.find((s) => s.id === id)?.name ?? "";
  const gone = new Set(stores.filter(isDeleted).map((s) => s.id));
  const rows = deals.filter((d) => !gone.has(d.storeId) && `${d.title} ${store(d.storeId)}`.toLowerCase().includes(q.toLowerCase()));
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="font-medium text-zinc-800">{label}</span>
        <span className="text-xs text-zinc-500">{value.length} selected</span>
      </div>
      <Input placeholder="Search deal or store…" value={q} onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
      <ul className="mt-2 max-h-64 divide-y divide-zinc-100 overflow-y-auto rounded-lg ring-1 ring-inset ring-zinc-200">
        {rows.map((d) => (
          <li key={d.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-zinc-50">
              <input type="checkbox" className="h-4 w-4 shrink-0 accent-brand-600" checked={value.includes(d.id)} onChange={() => toggle(d.id)} />
              <span className="min-w-0">
                <span className="block truncate text-sm text-zinc-900">{d.title}</span>
                <span className="block truncate text-xs text-zinc-500">{store(d.storeId)}</span>
              </span>
            </label>
          </li>
        ))}
        {!rows.length && <li className="px-3 py-4 text-center text-sm text-zinc-500">{deals.length ? "No match." : "No published deals yet."}</li>}
      </ul>
    </div>
  );
}
