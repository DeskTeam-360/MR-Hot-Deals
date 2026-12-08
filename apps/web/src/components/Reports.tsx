"use client";

import { documentId, orderBy, where, type Timestamp } from "firebase/firestore";
import { useMemo, useState } from "react";
import { AnnualReport } from "./AnnualReport";
import { BarChart, RankBars } from "./BarChart";
import { DateRange } from "./DateRange";
import { RadarChart } from "./RadarChart";
import { Button, Card, PageTitle, Select, Stat, Table } from "./ui";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { money } from "@/lib/format";
import { peaks } from "@/lib/peaks";
import { lastDays, rangeWhere, type Range } from "@/lib/range";
import { notDeleted } from "@/lib/stores";
import { useCollection } from "@/lib/hooks";

type Day = { redemptions?: number; claims?: number; purchases?: number; orders?: number; revenue?: number; credited?: number; refunds?: number; refunded?: number; newUsers?: number };

const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Reports from daily counters. `storeId` fixes the scope (merchant view); admins can pick a store. */
export function Reports({ storeId: fixed, embedded }: { storeId?: string; embedded?: boolean }) {
  // `embedded`: shown inside the admin store page, so keep admin wording and drop the page header.
  const [picked, setPicked] = useState("");
  const [view, setView] = useState<"period" | "annual">("period");
  const storeId = fixed ?? (picked || undefined);
  const merchant = !!fixed && !embedded;
  const [range, setRange] = useState<Range>(() => lastDays(30));
  // One entry per calendar day in the range (stat bucket ids); capped at a year.
  const days = useMemo(() => {
    const end = new Date(`${range.to || lastDays(1).to}T00:00:00Z`);
    const start = range.from ? new Date(`${range.from}T00:00:00Z`) : new Date(end.getTime() - 29 * 86_400_000);
    const count = Math.min(366, Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1));
    return Array.from({ length: count }, (_, i) => new Date(end.getTime() - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10));
  }, [range]);
  const path = storeId ? `${Col.stores}/${storeId}/${Col.statsDaily}` : Col.statsDaily;
  const { data, error } = useCollection<Day>(path, [where(documentId(), ">=", days[0]), where(documentId(), "<=", days.at(-1)), orderBy(documentId())], [path, days[0], days.at(-1)]);
  const byDay = new Map(data.map((d) => [d.id, d]));

  // This month vs last month, independent of the range selector.
  const [year, month, today] = dayKey(new Date()).split("-").map(Number);
  const prev = new Date(Date.UTC(year, month - 2, 1));
  const ym = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
  const thisKey = ym(year, month), prevKey = ym(prev.getUTCFullYear(), prev.getUTCMonth() + 1);
  const { data: twoMonths } = useCollection<Day>(path, [where(documentId(), ">=", `${prevKey}-01`), orderBy(documentId())], [path, prevKey]);
  const monthDays = new Map(twoMonths.map((d) => [d.id, d]));
  const daysIn = (key: string) => new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5)), 0)).getUTCDate();
  const spokes = Math.max(daysIn(thisKey), daysIn(prevKey));
  const monthValues = (key: string, lastDay: number) => Array.from({ length: spokes }, (_, i) =>
    i < lastDay ? monthDays.get(`${key}-${String(i + 1).padStart(2, "0")}`)?.[merchant ? "credited" : "revenue"] ?? 0 : null);
  const monthName = (key: string) => new Date(`${key}-15T00:00:00Z`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const series = (k: keyof Day) => days.map((d) => ({ label: d.slice(5), value: byDay.get(d)?.[k] ?? 0 }));
  const sum = (k: keyof Day) => data.reduce((n, d) => n + (d[k] ?? 0), 0);

  // Top deals / stores come from the redemption records in the period.
  const { data: redemptions } = useCollection<{ couponId: string; storeId: string; locationId?: string; amountCredited: number; redeemedAt?: Timestamp }>(
    Col.redemptions,
    [...(storeId ? [where("storeId", "==", storeId)] : []), ...rangeWhere("redeemedAt", range), orderBy("redeemedAt", "desc")],
    [storeId, range.from, range.to],
  );
  const { data: coupons } = useCollection<{ title: string }>(Col.coupons, storeId ? [where("storeId", "==", storeId)] : [], [storeId]);
  const { data: stores } = useCollection<{ name: string }>(fixed ? null : Col.stores);

  const { data: locations } = useCollection<{ label?: string; city?: string }>(storeId ? `${Col.stores}/${storeId}/${Col.locations}` : null, [], [storeId]);
  const peak = peaks(redemptions.map((r) => r.redeemedAt));
  const byLocation = locations.map((l) => ({
    label: l.label || l.city || l.id,
    value: redemptions.filter((r) => r.locationId === l.id).length,
  })).sort((a, b) => b.value - a.value);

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

  const tabs = (
    <div className="mb-6 flex gap-1 border-b border-zinc-200 print:hidden">
      {([["period", "By date range"], ["annual", "Annual"]] as const).map(([key, label]) => (
        <button key={key} onClick={() => setView(key)}
          className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${view === key ? "border-brand-600 text-brand-700" : "border-transparent text-zinc-500 hover:text-zinc-800"}`}>
          {label}
        </button>
      ))}
    </div>
  );
  const storePicker = !fixed && (
    <Select value={picked} onChange={(e) => setPicked(e.target.value)} style={{ width: "auto" }} aria-label="Store">
      <option value="">All stores</option>
      {notDeleted(stores).sort((a, b) => a.name.localeCompare(b.name)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
    </Select>
  );

  if (view === "annual") {
    return (
      <>
        <PageTitle actions={storePicker || undefined}>{embedded ? "" : "Reports"}</PageTitle>
        {tabs}
        <AnnualReport storeId={storeId} merchant={merchant} />
      </>
    );
  }

  return (
    <>
      <PageTitle
        description={embedded ? undefined : merchant ? "Performance of your deals." : storeId ? `Performance of ${storeName(storeId)}.` : "Marketplace performance."}
        actions={<>
          {storePicker}
          <DateRange value={range} onChange={setRange} initial="d30" allowAll={false} />
          <Button variant="secondary" onClick={exportCsv}>Export CSV</Button>
        </>}
      >{embedded ? "" : "Reports"}</PageTitle>
      {tabs}
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="mb-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Redemptions" value={sum("redemptions")} />
        <Stat label="Claims + purchases" value={sum("claims") + sum("purchases")} />
        {merchant
          ? <Stat label="Credited to you" value={money(sum("credited"))} />
          : <Stat label="Revenue" value={money(sum("revenue") - sum("refunded"))} />}
        {merchant
          ? <Stat label="Paid purchases" value={sum("purchases")} />
          : <Stat label={storeId ? "Owed to store" : "Owed to stores"} value={money(sum("credited"))} />}
      </div>

      <RadarChart
        title={merchant ? "Daily earnings: this month vs last month" : "Daily revenue: this month vs last month"}
        format={(v) => money(Math.round(v))}
        series={[
          { name: monthName(thisKey), color: "#2a78d6", values: monthValues(thisKey, today) },
          { name: monthName(prevKey), color: "#eb6834", values: monthValues(prevKey, daysIn(prevKey)) },
        ]}
      />

      <div className="grid lg:grid-cols-2 gap-x-6 lg:[&>*:last-child:nth-child(odd)]:col-span-2">
        <BarChart title="Redemptions per day" data={series("redemptions")} />
        <BarChart tone="teal" title="Free claims per day" data={series("claims")} />
        {merchant
          ? <BarChart tone="violet" title="Credited per day" data={series("credited")} format={(n) => money(n)} />
          : <BarChart tone="violet" title="Revenue per day" data={series("revenue")} format={(n) => money(n)} />}
        <BarChart tone="teal" title="Paid purchases per day" data={series("purchases")} />
        {!storeId && <BarChart tone="amber" title="New users per day" data={series("newUsers")} />}
        <BarChart tone="amber" title="Busiest hours (redemptions)" data={peak.hours} />
        <RankBars title="Busiest weekdays" description="Redemptions by day of the week" data={peak.days} />
        {storeId && <RankBars tone="violet" title="Redemptions by location" data={byLocation} />}
      </div>

      <div className="grid lg:grid-cols-2 gap-x-6 lg:[&>*:last-child:nth-child(odd)]:col-span-2">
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
