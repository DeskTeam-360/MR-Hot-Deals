"use client";

import { orderBy, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { BarChart } from "@/components/BarChart";
import { DateRange } from "@/components/DateRange";
import type { StoreDoc } from "@/components/StoreForm";
import { Tabs } from "@/components/Tabs";
import { Button, Card, ErrorText, PageTitle, Stat, Table } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { date, money } from "@/lib/format";
import { useCollection, useDoc } from "@/lib/hooks";
import { lastDays, rangeWhere, type Range } from "@/lib/range";

type Ledger = { type: string; amount: number; createdAt?: Timestamp };
type Payout = { amount: number; period?: string; reference?: string; createdAt?: Timestamp };

const TYPES: Record<string, string> = { redeem_credit: "Coupon redeemed", subscription_credit: "Membership payment", payout: "Payout to you" };
const monthOf = (t?: Timestamp) => (t ? t.toDate().toLocaleDateString("en-CA").slice(0, 7) : "");

/** One bar per calendar month between the first and last entry (empty months included). */
function perMonth(items: { createdAt?: Timestamp; amount: number }[], months: string[]) {
  return months.map((m) => ({ label: m, value: items.filter((x) => monthOf(x.createdAt) === m).reduce((n, x) => n + x.amount, 0) }));
}
function monthsBetween(keys: string[]) {
  const sorted = keys.filter(Boolean).sort();
  const out: string[] = [];
  for (let m = sorted[0]; m && m <= sorted[sorted.length - 1]; ) {
    out.push(m);
    const [y, mm] = m.split("-").map(Number);
    m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, "0")}`;
  }
  return out;
}

export default function MerchantPayoutsPage() {
  const { storeId, role } = useAuth();
  const [range, setRange] = useState<Range>(() => lastDays(90));
  const [tab, setTab] = useState<"payouts" | "ledger">("payouts");
  const ok = role === "merchant_owner" && storeId;
  const query = [where("storeId", "==", storeId), ...rangeWhere("createdAt", range), orderBy("createdAt", "desc")];
  const { data: store } = useDoc<StoreDoc>(storeId ? `${Col.stores}/${storeId}` : null);
  const { data: ledger, error } = useCollection<Ledger>(ok ? Col.ledger : null, query, [storeId, range.from, range.to]);
  const { data: payouts, error: payoutError } = useCollection<Payout>(ok ? Col.payouts : null, query, [storeId, range.from, range.to]);
  if (role !== "merchant_owner") return <p>Only the store owner can see balances.</p>;

  const credits = ledger.filter((l) => l.amount > 0);
  const earned = credits.reduce((n, l) => n + l.amount, 0);
  const paid = payouts.reduce((n, p) => n + p.amount, 0);
  const months = monthsBetween([...credits, ...payouts].map((x) => monthOf(x.createdAt)));

  const exportCsv = () => {
    const name = `${tab}-${range.from || "start"}_${range.to || "today"}.csv`;
    if (tab === "payouts") {
      downloadCsv(name, ["Date", "Amount (USD)", "Period", "Reference"], payouts.map((p) => [date(p.createdAt), p.amount / 100, p.period ?? "", p.reference ?? ""]));
    } else {
      downloadCsv(name, ["Date", "Type", "Amount (USD)"], ledger.map((l) => [date(l.createdAt), TYPES[l.type] ?? l.type, l.amount / 100]));
    }
  };

  return (
    <>
      <PageTitle
        description={`Credited when a paid deal is redeemed, after ${((store?.commissionRate ?? 0.15) * 100).toFixed(1)}% commission.`}
        actions={<div className="flex flex-wrap gap-2 print:hidden">
          <DateRange value={range} onChange={setRange} initial="d90" />
          <Button variant="secondary" onClick={exportCsv}>Export CSV</Button>
        </div>}
      >Balance &amp; Payouts</PageTitle>
      <ErrorText>{error ?? payoutError}</ErrorText>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Still owed to you" value={money(store?.balance)} accent />
        <Stat label="Earned in period" value={money(earned)} />
        <Stat label="Paid to you in period" value={money(paid)} />
      </div>
      <div className="grid gap-x-6 lg:grid-cols-2">
        <BarChart tone="violet" title="Earnings per month" format={(n) => money(n)} data={perMonth(credits, months)} />
        <BarChart tone="teal" title="Payouts per month" format={(n) => money(n)} data={perMonth(payouts, months)} />
      </div>
      <Tabs value={tab} onChange={setTab} items={[["payouts", "Payouts received"], ["ledger", "All transactions"]] as const} />
      <Card>
        {tab === "payouts" ? (
          <Table head={["Date", "Amount", "Period", "Reference"]} empty={!payouts.length}>
            {payouts.map((p) => <tr key={p.id}><td>{date(p.createdAt)}</td><td className="font-medium">{money(p.amount)}</td><td>{p.period ?? "—"}</td><td>{p.reference ?? "—"}</td></tr>)}
          </Table>
        ) : (
          <Table head={["Date", "Type", "Amount"]} empty={!ledger.length}>
            {ledger.map((l) => <tr key={l.id}><td>{date(l.createdAt)}</td><td>{TYPES[l.type] ?? l.type}</td><td className={l.amount < 0 ? "text-red-700" : ""}>{money(l.amount)}</td></tr>)}
          </Table>
        )}
      </Card>
    </>
  );
}
