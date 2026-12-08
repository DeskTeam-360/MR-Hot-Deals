"use client";

import { Input } from "./ui";
import { DAY_LABEL, DAYS, type Day, type DayHours, type OpeningHours } from "@/lib/hours";

/** Weekly opening hours. Unchecked day = closed. */
export function HoursEditor({ value, onChange }: { value: OpeningHours; onChange: (h: OpeningHours) => void }) {
  const set = (d: Day, v: DayHours) => onChange({ ...value, [d]: v });
  const first = DAYS.map((d) => value[d]).find(Boolean);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-zinc-800">Opening hours</span>
        <button type="button" className="text-xs font-semibold text-brand-600 hover:text-brand-800"
          onClick={() => onChange(Object.fromEntries(DAYS.map((d) => [d, first ?? { open: "10:00", close: "21:00" }])) as OpeningHours)}>
          {first ? "Copy to all days" : "Open every day 10–21"}
        </button>
      </div>
      <div className="space-y-1.5">
        {DAYS.map((d) => {
          const h = value[d];
          return (
            <div key={d} className="flex items-center gap-2 text-sm">
              <label className="flex w-20 items-center gap-1.5">
                <input type="checkbox" checked={!!h} onChange={(e) => set(d, e.target.checked ? first ?? { open: "10:00", close: "21:00" } : null)} />
                {DAY_LABEL[d]}
              </label>
              {h ? (
                <>
                  <Input type="time" required className="!w-32" value={h.open} onChange={(e) => set(d, { ...h, open: e.target.value })} />
                  <span className="text-zinc-400">–</span>
                  <Input type="time" required className="!w-32" value={h.close} onChange={(e) => set(d, { ...h, close: e.target.value })} />
                </>
              ) : <span className="text-zinc-400">Closed</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
