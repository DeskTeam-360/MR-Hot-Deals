"use client";

import { orderBy, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import type { StoreDoc } from "@/components/StoreForm";
import { Button, Card, Input, PageTitle, Stat, Table } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { date, money } from "@/lib/format";
import { useCollection, useDoc } from "@/lib/hooks";

type Entry = { type: string; amount: number; refId?: string; createdAt?: Timestamp };

/** Monthly statement. "Print / PDF" uses the browser's print dialog. */
export default function StatementPage() {
  const { storeId, role } = useAuth();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [y, m] = month.split("-").map(Number);
  const { data: store } = useDoc<StoreDoc>(storeId ? `${Col.stores}/${storeId}` : null);
  const { data } = useCollection<Entry>(
    storeId && role === "merchant_owner" && y ? Col.ledger : null,
    y ? [where("storeId", "==", storeId), where("createdAt", ">=", new Date(y, m - 1, 1)), where("createdAt", "<", new Date(y, m, 1)), orderBy("createdAt", "desc")] : [],
    [storeId, month]);
  if (role !== "merchant_owner") return <p>Only the store owner can see statements.</p>;
  const earned = data.filter((e) => e.amount > 0).reduce((n, e) => n + e.amount, 0);
  const paid = -data.filter((e) => e.amount < 0).reduce((n, e) => n + e.amount, 0);
  const label = (t: string) => (t === "redeem_credit" ? "Coupon redeemed" : t === "payout" ? "Payout to you" : t);

  return (
    <>
      <PageTitle description={store?.name} actions={<div className="flex gap-2 print:hidden">
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        <Button variant="secondary" onClick={() => downloadCsv(`statement-${month}.csv`, ["Date", "Type", "Amount (USD)", "Reference"],
          data.map((e) => [e.createdAt?.toDate().toISOString(), label(e.type), e.amount / 100, e.refId]))}>CSV</Button>
        <Button onClick={() => window.print()}>Print / PDF</Button>
      </div>}>Statement {month}</PageTitle>
      <div className="mb-6 grid grid-cols-3 gap-4">
        <Stat label="Earned" value={money(earned)} />
        <Stat label="Paid out" value={money(paid)} />
        <Stat label="Current balance" value={money(store?.balance)} accent />
      </div>
      <Card>
        <Table head={["Date", "Type", "Amount"]} empty={!data.length}>
          {data.map((e) => <tr key={e.id}><td>{date(e.createdAt)}</td><td>{label(e.type)}</td><td>{money(e.amount)}</td></tr>)}
        </Table>
      </Card>
    </>
  );
}
