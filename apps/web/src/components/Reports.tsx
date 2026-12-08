"use client";

import { documentId, orderBy, where } from "firebase/firestore";
import { useMemo, useState } from "react";
import { BarChart } from "./BarChart";
import { Button, Card, PageTitle, Select, Stat, Table } from "./ui";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { money } from "@/lib/format";
import { useCollection } from "@/lib/hooks";

type Day = { redemptions?: number; claims?: number; purchases?: number; orders?: number; revenue?: number; credited?: number; refunds?: number; refunded?: number; newUsers?: number };

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Reports from daily counters. `storeId` scopes to one store (merchant view). */
export function Reports({ storeId }: { storeId?: string }) {
  const [range, setRange] = useState(30);
  const days = useMemo(() => Array.from({ length: range }, (_, i) => dayKey(new Date(Date.now() - (range - 1 - i) * 86_400_000))), [range]);
  const path = storeId ? `${Col.stores}/${storeId}/${Col.statsDaily}` : Col.statsDaily;
  const { data, error } = useCollection<Day>(path, [where(documentId(), ">=", days[0]), orderBy(documentId())], [days[0]]);
  const byDay = new Map(data.map((d) => [d.id, d]));
  const series = (k: keyof Day) => days.map((d) => ({ label: d.slice(5), value: byDay.get(d)?.[k] ?? 0 }));
  const sum = (k: keyof Day) => data.reduce((n, d) => n + (d[k] ?? 0), 0);

  // Top deals / stores come from the redemption records in the period.
  const since = useMemo(() => new Date(Date.now() - range * 86_400_000), [range]);
  const { data: redemptions } = useCollection<{ couponId: string; storeId: string; amountCredited: number }>(
    Col.redemptions,
    [...(storeId ? [where("storeId", "==", storeId)] : []), where("redeemedAt", ">=", since), orderBy("redeemedAt", "desc")],
    [storeId, range],
  );
  const { data: coupons } = useCollection<{ title: string }>(Col.coupons, storeId ? [where("storeId", "==", storeId)] : [], [storeId]);
  const { data: stores } = useCollection<{ name: string }>(storeId ? null : Col.stores);

  const top = (key: "couponId" | "storeId") => {
    const m = new Map<string, number>();
    redemptions.forEach((r) => m.set(r[key], (m.get(r[key]) ?? 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10);
  };
  const title = (id: string) => coupons.find((c) => c.id === id)?.title ?? id;
  const storeName = (id: string) => stores.find((s) => s.id === id)?.name ?? id;

  const exportCsv = () =>
    downloadCsv(`report-${days[0]}_${days.at(-1)}.csv`,
      ["Day", "Redemptions", "Free claims", "Purchases", "Revenue (USD)", "Credited to stores (USD)", "Refunded (USD)", "New users"],
      days.map((d) => {
        const x: Day = byDay.get(d) ?? {};
        return [d, x.redemptions ?? 0, x.claims ?? 0, x.purchases ?? 0, (x.revenue ?? 0) / 100, (x.credited ?? 0) / 100, (x.refunded ?? 0) / 100, x.newUsers ?? 0];
      }));

  return (
    <>
      <PageTitle
        description={storeId ? "Performance of your deals." : "Marketplace performance."}
        actions={<>
          <Select value={range} onChange={(e) => setRange(Number(e.target.value))} style={{ width: "auto" }}>
            <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
          </Select>
          <Button variant="secondary" onClick={exportCsv}>Export CSV</Button>
        </>}
      >Reports</PageTitle>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="mb-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Redemptions" value={sum("redemptions")} />
        <Stat label="Claims + purchases" value={sum("claims") + sum("purchases")} />
        {storeId
          ? <Stat label="Credited to you" value={money(sum("credited"))} />
          : <Stat label="Revenue" value={money(sum("revenue") - sum("refunded"))} />}
        {storeId
          ? <Stat label="Paid purchases" value={sum("purchases")} />
          : <Stat label="Owed to stores" value={money(sum("credited"))} />}
      </div>

      <div className="grid lg:grid-cols-2 gap-x-6">
        <BarChart title="Redemptions per day" data={series("redemptions")} />
        <BarChart tone="teal" title="Free claims per day" data={series("claims")} />
        {storeId
          ? <BarChart tone="violet" title="Credited per day" data={series("credited")} format={(n) => money(n)} />
          : <BarChart tone="violet" title="Revenue per day" data={series("revenue")} format={(n) => money(n)} />}
        {!storeId && <BarChart tone="amber" title="New users per day" data={series("newUsers")} />}
      </div>

      <div className="grid lg:grid-cols-2 gap-x-6">
        <Card title="Top deals" description="By redemptions in the period">
          <Table head={["Deal", "Redemptions"]} empty={!redemptions.length}>
            {top("couponId").map(([id, n]) => <tr key={id}><td>{title(id)}</td><td>{n}</td></tr>)}
          </Table>
        </Card>
        {!storeId && (
          <Card title="Top stores" description="By redemptions in the period">
            <Table head={["Store", "Redemptions"]} empty={!redemptions.length}>
              {top("storeId").map(([id, n]) => <tr key={id}><td>{storeName(id)}</td><td>{n}</td></tr>)}
            </Table>
          </Card>
        )}
      </div>
    </>
  );
}
