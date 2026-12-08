"use client";

import { documentId, orderBy, where } from "firebase/firestore";
import { BarChart } from "./BarChart";
import { Col } from "@/lib/collections";
import { money } from "@/lib/format";
import { useCollection } from "@/lib/hooks";
import { lastDays } from "@/lib/range";

type Day = { redemptions?: number; revenue?: number; credited?: number };

/** Last 14 days at a glance, for the dashboards. */
export function Trends({ storeId }: { storeId?: string }) {
  const { from, to } = lastDays(14);
  const path = storeId ? `${Col.stores}/${storeId}/${Col.statsDaily}` : Col.statsDaily;
  const { data } = useCollection<Day>(path, [where(documentId(), ">=", from), where(documentId(), "<=", to), orderBy(documentId())], [path, from, to]);
  const byDay = new Map(data.map((d) => [d.id, d]));
  const end = Date.parse(`${to}T00:00:00Z`);
  const days = Array.from({ length: 14 }, (_, i) => new Date(end - (13 - i) * 86_400_000).toISOString().slice(0, 10));
  const series = (k: keyof Day) => days.map((d) => ({ label: d.slice(5), value: byDay.get(d)?.[k] ?? 0 }));

  return (
    <div className="grid gap-x-6 lg:grid-cols-2">
      <BarChart title="Redemptions, last 14 days" data={series("redemptions")} />
      <BarChart tone="violet" title={storeId ? "Earnings, last 14 days" : "Revenue, last 14 days"}
        data={series(storeId ? "credited" : "revenue")} format={(n) => money(n)} />
    </div>
  );
}
