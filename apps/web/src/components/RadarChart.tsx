"use client";

import { useState } from "react";
import { Card } from "./ui";

export type RadarSeries = { name: string; color: string; values: (number | null)[] };

const SIZE = 420, C = SIZE / 2, R = 170;

/** Day-of-month radar comparing months. Spoke = day, distance from centre = value. */
export function RadarChart({ title, series, format }: { title: string; series: RadarSeries[]; format: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const n = Math.max(...series.map((s) => s.values.length));
  const max = Math.max(1, ...series.flatMap((s) => s.values.map((v) => v ?? 0)));
  const point = (i: number, v: number) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    return [C + Math.cos(a) * (v / max) * R, C + Math.sin(a) * (v / max) * R] as const;
  };
  // Days that have not happened yet are null and left out of the shape.
  const shape = (s: RadarSeries) => s.values.flatMap((v, i) => (v == null ? [] : [point(i, v).join(",")]));
  const total = (s: RadarSeries) => s.values.reduce<number>((t, v) => t + (v ?? 0), 0);

  return (
    <Card
      title={title}
      description={hover == null ? "Day of month around the circle" :
        `Day ${hover + 1}: ${series.map((s) => `${s.name} ${s.values[hover] == null ? "—" : format(s.values[hover]!)}`).join(" · ")}`}
      actions={<button className="text-sm font-medium text-zinc-500 hover:text-brand-700" onClick={() => setTable((t) => !t)}>{table ? "Chart" : "Table"}</button>}
    >
      <div className="mb-3 flex flex-wrap justify-center gap-5 text-sm">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            <span className="text-zinc-700">{s.name}</span>
            <span className="font-semibold text-zinc-900">{format(total(s))}</span>
          </span>
        ))}
      </div>
      {table ? (
        <div className="mx-auto max-h-96 max-w-md overflow-auto text-sm">
          <div className="grid grid-cols-3 border-b border-zinc-200 py-1 font-medium text-zinc-500"><span>Day</span>{series.map((s) => <span key={s.name} className="text-right">{s.name}</span>)}</div>
          {Array.from({ length: n }, (_, i) => (
            <div key={i} className="grid grid-cols-3 border-b border-zinc-100 py-1">
              <span className="text-zinc-500">{i + 1}</span>
              {series.map((s) => <span key={s.name} className="text-right">{s.values[i] == null ? "—" : format(s.values[i]!)}</span>)}
            </div>
          ))}
        </div>
      ) : (
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="mx-auto w-full max-w-lg" role="img" aria-label={title} onMouseLeave={() => setHover(null)}>
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <circle cx={C} cy={C} r={R * f} fill="none" stroke="#e4e4e7" />
              <text x={C + 3} y={C - R * f - 3} fontSize="9" fill="#a1a1aa">{format(max * f)}</text>
            </g>
          ))}
          {Array.from({ length: n }, (_, i) => {
            const [x, y] = point(i, max);
            const [lx, ly] = point(i, max * 1.1);
            return (
              <g key={i} onMouseEnter={() => setHover(i)}>
                <line x1={C} y1={C} x2={x} y2={y} stroke={hover === i ? "#71717a" : "#f4f4f5"} />
                <text x={lx} y={ly} fontSize="9" textAnchor="middle" dominantBaseline="middle" fill={hover === i ? "#18181b" : "#a1a1aa"}>{i + 1}</text>
                <line x1={C} y1={C} x2={lx} y2={ly} stroke="transparent" strokeWidth={14} />
              </g>
            );
          })}
          {series.map((s) => {
            const pts = shape(s);
            return pts.length > 1 && (
              <polygon key={s.name} points={pts.join(" ")} fill={s.color} fillOpacity={0.12} stroke={s.color} strokeWidth={2} strokeLinejoin="round" pointerEvents="none" />
            );
          })}
          {hover != null && series.map((s) => {
            const v = s.values[hover];
            if (v == null) return null;
            const [x, y] = point(hover, v);
            return <circle key={s.name} cx={x} cy={y} r={4} fill={s.color} stroke="#fff" strokeWidth={2} pointerEvents="none" />;
          })}
        </svg>
      )}
    </Card>
  );
}
