"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, rangeWhere, type Range } from "@/lib/range";
import { orderBy, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { Button, Card, ErrorText, Input, PageTitle, Table, useAction } from "@/components/ui";
import type { StoreDoc } from "@/components/StoreForm";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { date, money, toCents } from "@/lib/format";
import { useCollection } from "@/lib/hooks";

type Payout = { storeId: string; amount: number; period?: string; note?: string; reference?: string; createdAt?: Timestamp };

export default function PayoutsPage() {
  const [range, setRange] = useState<Range>(ALL_TIME);
  const { data: stores } = useCollection<StoreDoc>(Col.stores, [orderBy("balance", "desc")]);
  const { data: payouts } = useCollection<Payout>(Col.payouts, [...rangeWhere("createdAt", range), orderBy("createdAt", "desc")], [range.from, range.to]);
  const name = (id: string) => stores.find((s) => s.id === id)?.name ?? id;
  return (
    <>
      <PageTitle>Payouts</PageTitle>
      <Card title="Store balances (owed to merchants)">
        <Table head={["Store", "Balance", "Record payout"]} empty={!stores.length}>
          {stores.map((s) => <BalanceRow key={s.id} id={s.id} name={s.name} balance={s.balance ?? 0} />)}
        </Table>
      </Card>
      <Card title="Payout history" actions={<DateRange value={range} onChange={setRange} />}>
        <Table head={["Date", "Store", "Amount", "Period", "Reference"]} empty={!payouts.length}>
          {payouts.map((p) => (
            <tr key={p.id}><td>{date(p.createdAt)}</td><td>{name(p.storeId)}</td><td>{money(p.amount)}</td><td>{p.period ?? "—"}</td><td>{p.reference ?? "—"}</td></tr>
          ))}
        </Table>
      </Card>
    </>
  );
}

function BalanceRow({ id, name, balance }: { id: string; name: string; balance: number }) {
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState("");
  const [reference, setReference] = useState("");
  const { busy, error, run } = useAction();
  return (
    <tr>
      <td>{name}</td>
      <td className="font-medium">{money(balance)}</td>
      <td>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (!confirm(`Record payout of $${amount} to ${name}?`)) return;
          run(async () => {
            await call("recordPayout", { storeId: id, amount: toCents(amount), period, reference });
            setAmount(""); setPeriod(""); setReference("");
          });
        }}>
          <Input className="w-28" type="number" step="0.01" min="0.01" required placeholder="Amount $" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Input className="w-32" placeholder="Period (2026-12)" value={period} onChange={(e) => setPeriod(e.target.value)} />
          <Input className="w-40" placeholder="Bank ref" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Button disabled={busy || balance <= 0}>Record</Button>
        </form>
        <ErrorText>{error}</ErrorText>
      </td>
    </tr>
  );
}
