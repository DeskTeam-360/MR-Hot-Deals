"use client";

import { orderBy, type Timestamp } from "firebase/firestore";
import { Badge, Card } from "./ui";
import { Col } from "@/lib/collections";
import { date } from "@/lib/format";
import { useCollection } from "@/lib/hooks";

type Change = { from: unknown; to: unknown };
type Review = { kind: "new" | "edit"; decision: "approved" | "rejected"; reason?: string | null; changes: Record<string, Change>; at?: Timestamp };

export function showValue(v: unknown): string {
  if (v == null || v === "") return "—";
  if (typeof v === "object" && "seconds" in (v as object)) return new Date((v as { seconds: number }).seconds * 1000).toLocaleString();
  if (Array.isArray(v)) return v.length ? v.map(showValue).join(", ") : "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Field-by-field before/after table. */
export function ChangeList({ changes }: { changes: Record<string, Change> }) {
  const keys = Object.keys(changes);
  if (!keys.length) return <p className="text-sm text-zinc-500">No field changes.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead><tr className="text-left text-zinc-400"><th className="py-1 pr-3 font-medium">Field</th><th className="py-1 pr-3 font-medium">Before</th><th className="py-1 font-medium">After</th></tr></thead>
        <tbody className="divide-y divide-zinc-100">
          {keys.map((k) => (
            <tr key={k} className="align-top">
              <td className="py-1 pr-3 font-medium text-zinc-700">{k}</td>
              <td className="max-w-xs break-words py-1 pr-3 text-zinc-500">{showValue(changes[k].from)}</td>
              <td className="max-w-xs break-words py-1 text-zinc-900">{showValue(changes[k].to)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ReviewHistory({ couponId }: { couponId: string }) {
  const { data } = useCollection<Review>(`${Col.coupons}/${couponId}/${Col.reviews}`, [orderBy("at", "desc")], [couponId]);
  return (
    <Card title="Review history">
      {!data.length && <p className="text-sm text-zinc-500">No reviews yet.</p>}
      <ul className="space-y-3">
        {data.map((r) => (
          <li key={r.id} className="rounded-lg p-3 ring-1 ring-zinc-200">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge tone={r.decision === "approved" ? "green" : "red"}>{r.decision}</Badge>
              <span className="text-zinc-700">{r.kind === "new" ? "New deal" : "Edit to live deal"}</span>
              <span className="text-zinc-400">{date(r.at)}</span>
            </div>
            {r.reason && <p className="mt-1 text-sm text-red-700">Reason: {r.reason}</p>}
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-semibold text-brand-600">Show submitted changes</summary>
              <div className="mt-2"><ChangeList changes={r.changes ?? {}} /></div>
            </details>
          </li>
        ))}
      </ul>
    </Card>
  );
}
