"use client";

import { orderBy, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { Button, Card, PageTitle } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { date } from "@/lib/format";
import { useCollection, type WithId } from "@/lib/hooks";
import { DateRange } from "@/components/DateRange";
import { lastDays, rangeWhere, type Range } from "@/lib/range";

type Feedback = { userName: string; couponTitle: string; rating: number; text: string; reply?: string; createdAt?: Timestamp };

export default function ReviewsPage() {
  const { storeId } = useAuth();
  const [range, setRange] = useState<Range>(() => lastDays(90));
  const { data, error } = useCollection<Feedback>(storeId ? Col.feedback : null,
    [where("storeId", "==", storeId), ...rangeWhere("createdAt", range), orderBy("createdAt", "desc")], [storeId, range.from, range.to]);

  return (
    <>
      <PageTitle actions={<DateRange value={range} onChange={setRange} initial="d90" />}>Reviews</PageTitle>
      <p className="mb-4 text-sm text-gray-500">Private: only you, the customer who wrote it and Mr. Hot Deals can see these.</p>
      {error && <p className="mb-4 text-sm text-red-600">Could not load the reviews. Only the store owner can see them.</p>}
      {!error && !data.length && <Card><p className="text-sm text-gray-500">No reviews in these dates.</p></Card>}
      <div className="space-y-4">
        {data.map((f) => <Review key={f.id} f={f} />)}
      </div>
    </>
  );
}

function Review({ f }: { f: WithId<Feedback> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editing = draft !== null || !f.reply;
  const value = draft ?? "";

  async function send() {
    setBusy(true);
    setError("");
    try {
      await call("replyFeedback", { id: f.id, reply: value });
      setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the reply.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{f.userName} <span aria-label={`${f.rating} of 5 stars`} className="text-amber-500">{"\u2605".repeat(f.rating)}{"\u2606".repeat(5 - f.rating)}</span></p>
        <p className="text-xs text-gray-500">{f.couponTitle} · {date(f.createdAt)}</p>
      </div>
      {f.text && <p className="mt-2 whitespace-pre-wrap text-sm">{f.text}</p>}
      {editing ? (
        <div className="mt-3">
          <textarea aria-label="Your reply" className="w-full rounded-lg border border-gray-300 p-2 text-sm" rows={2} maxLength={1000}
            placeholder="Write a reply to this customer" value={value} onChange={(e) => setDraft(e.target.value)} />
          <div className="mt-2 flex gap-2">
            <Button onClick={send} disabled={busy || !value.trim()}>{busy ? "Sending\u2026" : "Send reply"}</Button>
            {f.reply && <Button variant="secondary" onClick={() => setDraft(null)}>Cancel</Button>}
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-lg bg-gray-50 p-3 text-sm">
          <p className="whitespace-pre-wrap"><span className="font-semibold">Your reply: </span>{f.reply}</p>
          <button type="button" className="mt-1 text-xs font-semibold text-red-600" onClick={() => setDraft(f.reply ?? "")}>Edit reply</button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </Card>
  );
}
