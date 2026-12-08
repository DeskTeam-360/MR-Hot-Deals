"use client";

import { useState } from "react";
import { Input, Select } from "./ui";
import { ALL_TIME, lastDays, lastMonth, thisMonth, type Range } from "@/lib/range";

const PRESETS: Record<string, { label: string; range: () => Range }> = {
  all: { label: "All time", range: () => ALL_TIME },
  today: { label: "Today", range: () => lastDays(1) },
  d7: { label: "Last 7 days", range: () => lastDays(7) },
  d30: { label: "Last 30 days", range: () => lastDays(30) },
  d90: { label: "Last 90 days", range: () => lastDays(90) },
  month: { label: "This month", range: thisMonth },
  prev: { label: "Last month", range: lastMonth },
};

/** Preset dropdown plus custom from/to dates. */
export function DateRange({ value, onChange, initial = "all", allowAll = true }: {
  value: Range; onChange: (r: Range) => void; initial?: keyof typeof PRESETS; allowAll?: boolean;
}) {
  const [preset, setPreset] = useState<string>(initial);
  const custom = (patch: Partial<Range>) => {
    const next = { ...value, ...patch };
    if (next.from && next.to && next.from > next.to) {
      if (patch.from !== undefined) next.to = next.from;
      else next.from = next.to;
    }
    setPreset("custom");
    onChange(next);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Select value={preset} style={{ width: "auto" }} aria-label="Date range" onChange={(e) => {
        setPreset(e.target.value);
        if (PRESETS[e.target.value]) onChange(PRESETS[e.target.value].range());
      }}>
        {Object.entries(PRESETS).filter(([k]) => allowAll || k !== "all").map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
        <option value="custom">Custom…</option>
      </Select>
      <Input type="date" className="!w-40" aria-label="From date" value={value.from} onChange={(e) => custom({ from: e.target.value })} />
      <span className="text-zinc-400">–</span>
      <Input type="date" className="!w-40" aria-label="To date" value={value.to} onChange={(e) => custom({ to: e.target.value })} />
    </div>
  );
}
