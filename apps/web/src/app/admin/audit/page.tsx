"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, rangeWhere, type Range } from "@/lib/range";
import { orderBy, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { ChangeList } from "@/components/ReviewHistory";
import { Badge, Button, Card, ErrorText, PageTitle, Select } from "@/components/ui";
import { Col } from "@/lib/collections";
import { date } from "@/lib/format";
import { nameOf, useCollection, usePaged } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";

type Log = { actorUid?: string | null; actorEmail?: string | null; action: string; collection: string; docId: string; storeId?: string | null; summary?: string; changes?: Record<string, { from: unknown; to: unknown }>; at?: Timestamp };

const AREAS = ["stores", "locations", "coupons", "campaigns", "categories", "areas", "appConfig", "merchantUsers", "merchantApplications", "users", "orders", "payouts", "notifications"];

export default function AuditPage() {
  const [area, setArea] = useState("all");
  const [range, setRange] = useState<Range>(ALL_TIME);
  const { user } = useAuth();
  const { data, hasMore, loadMore, error } = usePaged<Log>(Col.auditLogs, [...(area === "all" ? [] : [where("collection", "==", area)]), ...rangeWhere("at", range), orderBy("at", "desc")], [area, range.from, range.to]);
  const { data: team } = useCollection<{ displayName?: string; email?: string }>(Col.merchantUsers);
  const { data: stores } = useCollection<{ name: string }>(Col.stores);
  const actor = (id?: string | null) => (!id ? "Public / system" : id === user?.uid ? "You" : nameOf(team, id));

  return (
    <>
      <PageTitle
        description="Who changed what, and when."
        actions={
          <Select style={{ width: "auto" }} value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="all">Everything</option>{AREAS.map((a) => <option key={a}>{a}</option>)}
          </Select>
        }
      >Audit log</PageTitle>
      <div className="mb-4"><DateRange value={range} onChange={setRange} /></div>
      <Card flush>
        <ErrorText>{error}</ErrorText>
        {!data.length && <p className="px-5 py-10 text-center text-sm text-zinc-500">No activity yet.</p>}
        <ul className="divide-y divide-zinc-100">
          {data.map((l) => (
            <li key={l.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-zinc-900" title={l.actorUid ?? ""}>{l.actorEmail && l.actorUid !== user?.uid ? l.actorEmail : actor(l.actorUid)}</span>
                <Badge tone={l.action.includes("delete") || l.action.includes("reject") || l.action.includes("block") ? "red" : "neutral"}>{l.action.replace(/_/g, " ")}</Badge>
                <span className="text-zinc-600">{l.collection}{l.summary ? ` · ${l.summary}` : ""}</span>
                {l.storeId && <span className="text-zinc-400">@ {stores.find((s) => s.id === l.storeId)?.name ?? l.storeId}</span>}
                <span className="ml-auto text-xs text-zinc-400">{date(l.at)}</span>
              </div>
              {l.changes && Object.keys(l.changes).length > 0 && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-semibold text-brand-600">{Object.keys(l.changes).length} field(s)</summary>
                  <div className="mt-2"><ChangeList changes={l.changes} /></div>
                </details>
              )}
            </li>
          ))}
        </ul>
        {hasMore && <div className="py-3 text-center"><Button variant="secondary" onClick={loadMore}>Load more</Button></div>}
      </Card>
    </>
  );
}
