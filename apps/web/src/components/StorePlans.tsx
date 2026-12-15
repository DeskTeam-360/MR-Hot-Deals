"use client";

import { doc, updateDoc } from "firebase/firestore";
import { useState } from "react";
import { Button, Card, ErrorText, Field, Input, Notice, Select, Textarea, useAction } from "./ui";
import { Col } from "@/lib/collections";
import { call, fb } from "@/lib/firebase";
import { fromCents, toCents } from "@/lib/format";
import { useDoc } from "@/lib/hooks";

export const MAX_PLANS = 3;
export type StorePlan = { id?: string; name: string; cents: number; interval: "month" | "year"; perks?: string };
export type PlanStore = { plansAllowed?: boolean; plans?: StorePlan[] };

/** Admin switch: may this store sell its own memberships? */
export function PlansToggle({ storeId }: { storeId: string }) {
  const { data: store } = useDoc<PlanStore>(`${Col.stores}/${storeId}`);
  const { busy, error, run } = useAction();
  return (
    <Card title="Store memberships">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" disabled={busy || !store} checked={store?.plansAllowed === true}
          onChange={(e) => { const on = e.target.checked; run(async () => { await updateDoc(doc(fb().db, Col.stores, storeId), { plansAllowed: on }); }); }} />
        Let this store sell its own memberships (up to {MAX_PLANS} plans)
      </label>
      <p className="mt-1 text-xs text-zinc-500">Turning it off stops new sign-ups. People who already joined keep their membership until they cancel.</p>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}

type Row = { id?: string; name: string; price: string; interval: "month" | "year"; perks: string };

/** The owner's plan editor. */
export function PlansEditor({ storeId }: { storeId: string }) {
  const { data: store, loading } = useDoc<PlanStore>(`${Col.stores}/${storeId}`);
  if (loading || !store) return <p className="text-zinc-500">Loading…</p>;
  if (!store.plansAllowed) return <Notice>Memberships are not enabled for your store. Contact Mr. Hot Deals to turn them on.</Notice>;
  return <Editor key={storeId} storeId={storeId} initial={store.plans ?? []} />;
}

function Editor({ storeId, initial }: { storeId: string; initial: StorePlan[] }) {
  const [rows, setRows] = useState<Row[]>(() => initial.map((p) => ({ id: p.id, name: p.name, price: fromCents(p.cents), interval: p.interval, perks: p.perks ?? "" })));
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const change = (next: Row[]) => { setRows(next); setSaved(false); };
  const patch = (i: number, v: Partial<Row>) => change(rows.map((r, j) => (j === i ? { ...r, ...v } : r)));
  const save = () => run(async () => {
    const res = await call<{ plans: StorePlan[] }>("saveStorePlans", {
      storeId,
      plans: rows.map((r) => ({ id: r.id, name: r.name, cents: toCents(r.price), interval: r.interval, perks: r.perks })),
    });
    setRows(res.plans.map((p) => ({ id: p.id, name: p.name, price: fromCents(p.cents), interval: p.interval, perks: p.perks ?? "" })));
    setSaved(true);
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}>
      {saved && <div className="mb-4"><Notice tone="green">Plans saved. Mark deals as members only in the deal editor.</Notice></div>}
      {rows.map((r, i) => (
        <Card key={r.id ?? i} title={`Plan ${i + 1}`} actions={<Button type="button" variant="danger" onClick={() => change(rows.filter((_, j) => j !== i))}>Remove</Button>}>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Name"><Input required maxLength={40} value={r.name} onChange={(e) => patch(i, { name: e.target.value })} placeholder="VIP" /></Field>
            <Field label="Price (USD)"><Input required type="number" min="1" max="1000" step="0.01" value={r.price} onChange={(e) => patch(i, { price: e.target.value })} /></Field>
            <Field label="Billed"><Select value={r.interval} onChange={(e) => patch(i, { interval: e.target.value as Row["interval"] })}>
              <option value="month">Every month</option><option value="year">Every year</option>
            </Select></Field>
            <div className="md:col-span-3"><Field label="What members get (one benefit per line, shown on the membership page in the app)"><Textarea rows={5} maxLength={600} placeholder={"10% off every visit\nFree drink on your birthday"} value={r.perks} onChange={(e) => patch(i, { perks: e.target.value })} /></Field></div>
          </div>
        </Card>
      ))}
      <p className="mb-3 text-xs text-zinc-500">A new price applies to new members only.</p>
      <div className="flex flex-wrap gap-2">
        {rows.length < MAX_PLANS && <Button type="button" variant="secondary" onClick={() => change([...rows, { name: "", price: "", interval: "month", perks: "" }])}>+ Add plan</Button>}
        <Button disabled={busy}>{busy ? "Saving…" : "Save plans"}</Button>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
