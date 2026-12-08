"use client";

import { useState } from "react";
import { Card } from "./ui";

export type Point = { label: string; value: number };

/** Single-series bar chart (one hue, hover tooltip, table view). One measure per chart. */
export function BarChart({ title, data, format = (n) => n.toLocaleString("en-US") }: {
  title: string; data: Point[]; format?: (n: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((n, d) => n + d.value, 0);
  const active = hover != null ? data[hover] : null;

  return (
    <Card
      title={title}
      description={active ? `${active.label}: ${format(active.value)}` : `Total ${format(total)}`}
      actions={<button className="text-sm font-medium text-zinc-500 hover:text-brand-700" onClick={() => setTable((t) => !t)}>{table ? "Chart" : "Table"}</button>}
    >
      {table ? (
        <div className="max-h-48 overflow-auto text-sm">
          {data.map((d) => (
            <div key={d.label} className="flex justify-between border-b border-zinc-100 py-1"><span className="text-zinc-500">{d.label}</span><span>{format(d.value)}</span></div>
          ))}
        </div>
      ) : total === 0 ? (
        <div className="grid h-48 place-items-center text-sm text-zinc-400">No data in this period.</div>
      ) : (
        <div>
          <div className="relative flex h-40 items-end gap-[2px] border-b border-zinc-200" onMouseLeave={() => setHover(null)}>
            <span className="absolute -top-1 left-0 text-[10px] text-zinc-400">{format(max)}</span>
            {data.map((d, i) => (
              <div key={d.label} className="flex h-full flex-1 items-end justify-center" onMouseEnter={() => setHover(i)} title={`${d.label}: ${format(d.value)}`}>
                <div className={`w-full max-w-8 rounded-t ${hover === i ? "bg-brand-800" : "bg-brand-600"}`} style={{ height: `${(d.value / max) * 92}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-zinc-400"><span>{data[0]?.label}</span><span>{data.at(-1)?.label}</span></div>
        </div>
      )}
    </Card>
  );
}
