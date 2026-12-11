"use client";

import { useState } from "react";
import { Button, Card, ErrorText, Notice, PageTitle, useAction } from "@/components/ui";
import { call } from "@/lib/firebase";

type DryRun = { dryRun: true; willDelete: Record<string, number>; willCreate: { name: string; locations: number; deal: string | null }[] };
type Done = { dryRun: false; deleted: Record<string, number>; created: { name: string; storeId: string; couponId: string | null }[] };

/** One-off tool: replace all merchants with the ten onboarding-document businesses. */
export default function ImportMerchantsPage() {
  const [preview, setPreview] = useState<DryRun | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [typed, setTyped] = useState("");
  const { busy, error, run } = useAction();

  return (
    <div className="space-y-6">
      <PageTitle description="Replace every current merchant with the businesses from the onboarding documents.">Import merchants</PageTitle>
      <Notice tone="red">This permanently deletes all stores, locations, deals, merchant links, wallet coupons, orders, redemptions, ledger, payouts, reviews and daily stats. It cannot be undone.</Notice>
      <Card title="1. Preview" description="Counts only, nothing is changed yet.">
        <Button disabled={busy} onClick={() => run(async () => { setDone(null); setPreview(await call<DryRun>("adminImportMerchants", { confirm: false })); })}>Preview</Button>
      </Card>
      {preview && (
        <Card title="2. Review and confirm">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className="mb-2 text-sm font-semibold">Will be deleted</div>
              <ul className="text-sm space-y-1">
                {Object.entries(preview.willDelete).map(([k, v]) => <li key={k} className="flex justify-between border-b py-1"><span>{k}</span><b>{v}</b></li>)}
              </ul>
            </div>
            <div>
              <div className="mb-2 text-sm font-semibold">Will be created ({preview.willCreate.length} stores)</div>
              <ul className="text-sm space-y-1">
                {preview.willCreate.map((s) => <li key={s.name} className="border-b py-1"><b>{s.name}</b> <span className="text-zinc-500">· {s.locations} location{s.locations === 1 ? "" : "s"}{s.deal ? ` · deal: ${s.deal}` : ""}</span></li>)}
              </ul>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder='Type REPLACE to confirm' className="rounded-md border px-3 py-2 text-sm" />
            <Button variant="danger" disabled={busy || typed !== "REPLACE"} onClick={() => run(async () => { setDone((await call<Done>("adminImportMerchants", { confirm: true }))); setPreview(null); setTyped(""); })}>
              {busy ? "Working…" : "Delete all and import"}
            </Button>
          </div>
        </Card>
      )}
      {done && (
        <Card title="Done">
          <ul className="text-sm space-y-1">
            {done.created.map((s) => <li key={s.storeId}>{s.name}{s.couponId ? " (with deal)" : ""}</li>)}
          </ul>
        </Card>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
