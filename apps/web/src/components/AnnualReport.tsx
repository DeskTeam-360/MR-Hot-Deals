"use client";

import { documentId, orderBy, where } from "firebase/firestore";
import { useState } from "react";
import { BarChart } from "./BarChart";
import { Button, Card, ErrorText, Select, Stat, Table } from "./ui";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { money } from "@/lib/format";
import { useCollection } from "@/lib/hooks";

type Day = { redemptions?: number; claims?: number; purchases?: number; revenue?: number; refunded?: number; credited?: number };
const KEYS = ["redemptions", "claims", "purchases", "revenue", "refunded", "credited"] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Calendar-year report (January to December), one row per month. */
export function AnnualReport({ storeId, merchant }: { storeId?: string; merchant: boolean }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const path = storeId ? `${Col.stores}/${storeId}/${Col.statsDaily}` : Col.statsDaily;
  const { data, error } = useCollection<Day>(
    path, [where(documentId(), ">=", `${year}-01-01`), where(documentId(), "<=", `${year}-12-31`), orderBy(documentId())], [path, year]);

  const months = MONTHS.map((name, i) => {
    const prefix = `${year}-${String(i + 1).padStart(2, "0")}`;
    const days = data.filter((d) => d.id.startsWith(prefix));
    return { name, ...Object.fromEntries(KEYS.map((k) => [k, days.reduce((n, d) => n + (d[k] ?? 0), 0)])) } as { name: string } & Required<Day>;
  });
  const total = (k: keyof Day) => months.reduce((n, m) => n + m[k], 0);
  const moneyKey = merchant ? "credited" : "revenue";
  const moneyLabel = merchant ? "Earnings" : "Revenue";

  const exportCsv = () => downloadCsv(`annual-${year}.csv`,
    ["Month", "Redemptions", "Free claims", "Purchases", "Revenue (USD)", "Refunded (USD)", "Credited to store (USD)"],
    [...months, { name: "Total", ...Object.fromEntries(KEYS.map((k) => [k, total(k)])) } as { name: string } & Required<Day>]
      .map((m) => [m.name, m.redemptions, m.claims, m.purchases, m.revenue / 100, m.refunded / 100, m.credited / 100]));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Select value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ width: "auto" }} aria-label="Year">
          {Array.from({ length: 6 }, (_, i) => thisYear - i).map((y) => <option key={y} value={y}>{y}</option>)}
        </Select>
        <Button variant="secondary" onClick={exportCsv}>Export CSV</Button>
        <Button variant="secondary" onClick={() => window.print()}>Print / PDF</Button>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="mb-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={`${moneyLabel} ${year}`} value={money(total(moneyKey))} />
        <Stat label="Redemptions" value={total("redemptions")} />
        <Stat label="Free claims" value={total("claims")} />
        <Stat label="Paid purchases" value={total("purchases")} />
      </div>
      <div className="grid lg:grid-cols-2 gap-x-6">
        <BarChart tone="violet" title={`${moneyLabel} per month`} format={(n) => money(n)} data={months.map((m) => ({ label: m.name, value: m[moneyKey] }))} />
        <BarChart title="Redemptions per month" data={months.map((m) => ({ label: m.name, value: m.redemptions }))} />
      </div>
      <Card title={`Annual summary ${year}`}>
        <Table head={["Month", "Redemptions", "Free claims", "Purchases", moneyLabel]}>
          {months.map((m) => (
            <tr key={m.name}><td className="font-medium">{m.name}</td><td>{m.redemptions}</td><td>{m.claims}</td><td>{m.purchases}</td><td>{money(m[moneyKey])}</td></tr>
          ))}
          <tr className="font-bold text-zinc-900"><td>Total</td><td>{total("redemptions")}</td><td>{total("claims")}</td><td>{total("purchases")}</td><td>{money(total(moneyKey))}</td></tr>
        </Table>
      </Card>
    </>
  );
}
