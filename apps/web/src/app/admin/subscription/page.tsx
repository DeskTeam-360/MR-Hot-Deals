"use client";

import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Button, Card, ErrorText, Field, Input, Notice, PageTitle, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { fromCents, toCents } from "@/lib/format";
import { useDoc } from "@/lib/hooks";

type Config = { enabled?: boolean; monthlyCents?: number; yearlyCents?: number };

/** Membership: whether buyers must subscribe to claim deals, and the two plan prices. */
export default function SubscriptionPage() {
  const { data, loading } = useDoc<Config>(`${Col.appConfig}/subscription`);
  const [enabled, setEnabled] = useState(false);
  const [monthly, setMonthly] = useState("");
  const [yearly, setYearly] = useState("");
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();

  useEffect(() => {
    if (!data) return;
    setEnabled(data.enabled === true);
    setMonthly(data.monthlyCents ? fromCents(data.monthlyCents) : "");
    setYearly(data.yearlyCents ? fromCents(data.yearlyCents) : "");
  }, [data]);

  async function save() {
    if (enabled && !(toCents(monthly) > 0 && toCents(yearly) > 0)) throw new Error("Set both prices before turning memberships on.");
    await setDoc(doc(fb().db, Col.appConfig, "subscription"), {
      enabled, currency: "usd", monthlyCents: toCents(monthly), yearlyCents: toCents(yearly), updatedAt: serverTimestamp(),
    }, { merge: true });
    setSaved(true);
  }

  return (
    <>
      <PageTitle description="Members can claim and buy deals. Everyone can still browse.">Membership</PageTitle>
      <Card>
        <form className="grid md:grid-cols-2 gap-5 max-w-2xl" onSubmit={(e) => { e.preventDefault(); setSaved(false); run(save); }}>
          <div className="md:col-span-2">
            <label className="text-sm flex items-center gap-2">
              <input type="checkbox" checked={enabled} onChange={(e) => { setEnabled(e.target.checked); setSaved(false); }} />
              <span className="font-medium">Require a membership to claim or buy deals</span>
            </label>
            <p className="mt-1 text-xs text-zinc-500">Off = everyone can claim deals, as today. Turn on only after the Stripe webhook also sends subscription events.</p>
          </div>
          <Field label="Monthly price (USD)"><Input type="number" min="0" step="0.01" value={monthly} onChange={(e) => { setMonthly(e.target.value); setSaved(false); }} placeholder="4.99" /></Field>
          <Field label="Yearly price (USD)"><Input type="number" min="0" step="0.01" value={yearly} onChange={(e) => { setYearly(e.target.value); setSaved(false); }} placeholder="49.99" /></Field>
          <div className="md:col-span-2 flex items-center gap-3">
            <Button disabled={busy || loading}>{busy ? "Saving…" : "Save"}</Button>
            <ErrorText>{error}</ErrorText>
          </div>
        </form>
      </Card>
      {saved && <Notice tone="green">Saved. New prices apply to new members; current members keep what they pay.</Notice>}
    </>
  );
}
