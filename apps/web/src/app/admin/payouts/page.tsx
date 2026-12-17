"use client";

import { orderBy, type Timestamp } from "firebase/firestore";
import { Fragment, useState } from "react";
import { DateRange } from "@/components/DateRange";
import type { StoreDoc } from "@/components/StoreForm";
import { Tabs } from "@/components/Tabs";
import { Button, Card, ErrorText, Field, Input, PageTitle, Stat, Table, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { call } from "@/lib/firebase";
import { date, money, toCents } from "@/lib/format";
import { useCollection, type WithId } from "@/lib/hooks";
import { lastDays, rangeWhere, type Range } from "@/lib/range";

type Payout = { storeId: string; amount: number; period?: string; reference?: string; createdAt?: Timestamp };

export default function PayoutsPage() {
  const [tab, setTab] = useState<"due" | "history">("due");
  const [search, setSearch] = useState("");
  const [paying, setPaying] = useState<string | null>(null);
  const [range, setRange] = useState<Range>(() => lastDays(90));
  const { data: stores } = useCollection<StoreDoc>(Col.stores, [orderBy("balance", "desc")]);
  const { data: payouts } = useCollection<Payout>(Col.payouts, [...rangeWhere("createdAt", range), orderBy("createdAt", "desc")], [range.from, range.to]);

  const name = (id: string) => stores.find((s) => s.id === id)?.name ?? id;
  const matches = (text: string) => text.toLowerCase().includes(search.trim().toLowerCase());
  const due = stores.filter((s) => (s.balance ?? 0) > 0);
  const dueRows = due.filter((s) => matches(s.name));
  const history = payouts.filter((p) => matches(name(p.storeId)));

  return (
    <>
      <PageTitle description="Money the platform still has to send to stores. Transfer it at your bank, then mark it as paid here.">Payouts</PageTitle>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:max-w-xl">
        <Stat label="Total to pay" value={money(due.reduce((n, s) => n + (s.balance ?? 0), 0))} accent />
        <Stat label="Stores waiting" value={due.length} />
      </div>
      <Tabs value={tab} onChange={setTab} items={[["due", "To pay"], ["history", "History"]] as const} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input className="max-w-xs" placeholder="Search store…" aria-label="Search store" value={search} onChange={(e) => setSearch(e.target.value)} />
        {tab === "history" && (
          <>
            <DateRange value={range} onChange={setRange} initial="d90" />
            <Button variant="secondary" onClick={() => downloadCsv("payouts.csv", ["Date", "Store", "Amount (USD)", "Period", "Reference"],
              history.map((p) => [date(p.createdAt), name(p.storeId), p.amount / 100, p.period ?? "", p.reference ?? ""]))}>Export CSV</Button>
          </>
        )}
      </div>

      {tab === "due" ? (
        <Card>
          <Table head={["Store", "To pay", ""]} empty={!dueRows.length}>
            {dueRows.map((s) => (
              <Fragment key={s.id}>
                <tr>
                  <td className="font-medium">{s.name}</td>
                  <td className="font-semibold">{money(s.balance)}</td>
                  <td className="text-right">
                    <Button variant={paying === s.id ? "secondary" : "primary"} onClick={() => setPaying(paying === s.id ? null : s.id)}>
                      {paying === s.id ? "Cancel" : "Mark as paid"}
                    </Button>
                  </td>
                </tr>
                {paying === s.id && <tr><td colSpan={3} className="bg-zinc-50"><PayForm store={s} onDone={() => setPaying(null)} /></td></tr>}
              </Fragment>
            ))}
          </Table>
        </Card>
      ) : (
        <Card>
          <Table head={["Date", "Store", "Amount", "Period", "Reference"]} empty={!history.length}>
            {history.map((p) => (
              <tr key={p.id}><td>{date(p.createdAt)}</td><td>{name(p.storeId)}</td><td>{money(p.amount)}</td><td>{p.period ?? "—"}</td><td>{p.reference ?? "—"}</td></tr>
            ))}
          </Table>
        </Card>
      )}
    </>
  );
}

/** Pre-filled with the whole balance; lower it for a partial payment. */
function PayForm({ store, onDone }: { store: WithId<StoreDoc>; onDone: () => void }) {
  const full = ((store.balance ?? 0) / 100).toFixed(2);
  const [amount, setAmount] = useState(full);
  const [period, setPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [reference, setReference] = useState("");
  const { busy, error, run } = useAction();
  return (
    <form className="flex flex-wrap items-end gap-3 py-1" onSubmit={(e) => {
      e.preventDefault();
      if (!confirm(`Record that you paid $${amount} to ${store.name}?`)) return;
      run(async () => {
        await call("recordPayout", { storeId: store.id, amount: toCents(amount), period, reference });
        onDone();
      });
    }}>
      <Field label="Amount ($)"><Input className="w-32" type="number" step="0.01" min="0.01" max={full} required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <Field label="Period"><Input className="w-44" type="month" value={period} onChange={(e) => setPeriod(e.target.value)} /></Field>
      <Field label="Bank reference (optional)"><Input className="w-56" value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
      <Button disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
