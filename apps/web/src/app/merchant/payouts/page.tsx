"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, rangeWhere, type Range } from "@/lib/range";
import { limit, orderBy, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { Card, PageTitle, Table } from "@/components/ui";
import type { StoreDoc } from "@/components/StoreForm";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { date, money } from "@/lib/format";
import { useCollection, useDoc } from "@/lib/hooks";

type Ledger = { type: string; amount: number; refId?: string; createdAt?: Timestamp };
type Payout = { amount: number; period?: string; reference?: string; createdAt?: Timestamp };

export default function MerchantPayoutsPage() {
  const { storeId, role } = useAuth();
  const [range, setRange] = useState<Range>(ALL_TIME);
  const ok = role === "merchant_owner" && storeId;
  const { data: store } = useDoc<StoreDoc>(storeId ? `${Col.stores}/${storeId}` : null);
  const { data: ledger } = useCollection<Ledger>(ok ? Col.ledger : null, [where("storeId", "==", storeId), ...rangeWhere("createdAt", range), orderBy("createdAt", "desc"), limit(200)], [storeId, range.from, range.to]);
  const { data: payouts } = useCollection<Payout>(ok ? Col.payouts : null, [where("storeId", "==", storeId), ...rangeWhere("createdAt", range), orderBy("createdAt", "desc")], [storeId, range.from, range.to]);
  if (role !== "merchant_owner") return <p>Only the store owner can see balances.</p>;
  return (
    <>
      <PageTitle actions={<DateRange value={range} onChange={setRange} />}>Balance & Payouts</PageTitle>
      <Card>
        <div className="text-sm text-zinc-500">Current balance owed to you</div>
        <div className="text-3xl font-bold">{money(store?.balance)}</div>
        <p className="text-xs text-zinc-500 mt-1">Credited when a paid deal is redeemed, after commission ({((store?.commissionRate ?? 0.15) * 100).toFixed(1)}%).</p>
      </Card>
      <Card title="Payouts">
        <Table head={["Date", "Amount", "Period", "Reference"]} empty={!payouts.length}>
          {payouts.map((p) => <tr key={p.id}><td>{date(p.createdAt)}</td><td>{money(p.amount)}</td><td>{p.period ?? "—"}</td><td>{p.reference ?? "—"}</td></tr>)}
        </Table>
      </Card>
      <Card title="Ledger">
        <Table head={["Date", "Type", "Amount"]} empty={!ledger.length}>
          {ledger.map((l) => <tr key={l.id}><td>{date(l.createdAt)}</td><td>{l.type}</td><td className={l.amount < 0 ? "text-red-700" : ""}>{money(l.amount)}</td></tr>)}
        </Table>
      </Card>
    </>
  );
}
