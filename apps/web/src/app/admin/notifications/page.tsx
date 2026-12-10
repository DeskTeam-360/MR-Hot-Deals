"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, rangeWhere, type Range } from "@/lib/range";
import { orderBy, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { Button, Card, ErrorText, Field, Input, PageTitle, Select, Table, Textarea, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { date } from "@/lib/format";
import { useCollection, usePaged } from "@/lib/hooks";

type Sent = { title: string; body: string; target: string; areaId?: string | null; sentAt?: Timestamp; result?: { successCount?: number; failureCount?: number } };
const empty = { title: "", body: "", target: "all", areaId: "", userId: "", couponId: "", kind: "important" };

export default function NotificationsPage() {
  const [f, setF] = useState(empty);
  const [done, setDone] = useState(false);
  const [range, setRange] = useState<Range>(ALL_TIME);
  const { data: areas } = useCollection<{ name: string }>(Col.areas, [orderBy("order")]);
  const { data: coupons } = useCollection<{ title: string }>(Col.coupons, [where("status", "==", "published")]);
  const { data: history, hasMore, loadMore } = usePaged<Sent>(Col.notifications, [...rangeWhere("sentAt", range), orderBy("sentAt", "desc")], [range.from, range.to], 20);
  const { busy, error, run } = useAction();
  const areaName = (id?: string | null) => areas.find((a) => a.id === id)?.name ?? id;

  const send = () => {
    const who = f.target === "all" ? "ALL app users" : f.target === "area" ? `users in ${areaName(f.areaId)}` : "one user";
    if (!confirm(`Send "${f.title}" to ${who}? This cannot be undone.`)) return;
    run(async () => { await call("sendNotification", f); setF(empty); setDone(true); });
  };

  return (
    <>
      <PageTitle description="Push notifications to the mobile app.">Notifications</PageTitle>
      <Card title="New notification">
        <form className="grid md:grid-cols-2 gap-5" onSubmit={(e) => { e.preventDefault(); setDone(false); send(); }}>
          <Field label="Title" hint={`${f.title.length}/60`}><Input required maxLength={60} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Audience">
            <Select value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })}>
              <option value="all">All users</option><option value="area">Users in an area</option><option value="user">One user (by ID)</option>
            </Select>
          </Field>
          {f.target === "area" && (
            <Field label="Area">
              <Select required value={f.areaId} onChange={(e) => setF({ ...f, areaId: e.target.value })}>
                <option value="">— select —</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
          )}
          {f.target === "user" && <Field label="User ID" hint="From the user's page URL"><Input required value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value.trim() })} /></Field>}
          {f.target === "user" && (
            <Field label="Message type" hint={f.kind === "promo" ? "Not sent if the user turned Deal alerts off" : "Always sent, even if Deal alerts are off"}>
              <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
                <option value="important">Important (order, refund, account)</option><option value="promo">Promotion</option>
              </Select>
            </Field>
          )}
          <Field label="Open deal when tapped (optional)">
            <Select value={f.couponId} onChange={(e) => setF({ ...f, couponId: e.target.value })}>
              <option value="">— none —</option>{coupons.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </Select>
          </Field>
          <div className="md:col-span-2"><Field label="Message" hint={`${f.body.length}/180`}><Textarea required maxLength={180} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field></div>
          <div className="md:col-span-2 flex items-center gap-3">
            <Button disabled={busy}>{busy ? "Sending…" : "Send notification"}</Button>
            {done && <span className="text-sm text-emerald-700">Sent.</span>}
            <ErrorText>{error}</ErrorText>
          </div>
        </form>
      </Card>
      <Card title="History" actions={<DateRange value={range} onChange={setRange} />}>
        <Table head={["Sent", "Title", "Message", "Audience", "Result"]} empty={!history.length}>
          {history.map((n) => (
            <tr key={n.id}>
              <td className="whitespace-nowrap">{date(n.sentAt)}</td><td className="font-medium">{n.title}</td><td>{n.body}</td>
              <td>{n.target === "area" ? areaName(n.areaId) : n.target}</td>
              <td>{n.result?.successCount != null ? `${n.result.successCount} ok, ${n.result.failureCount} failed` : "sent to topic"}</td>
            </tr>
          ))}
        </Table>
        {hasMore && <div className="pt-3 text-center"><Button variant="secondary" onClick={loadMore}>Load more</Button></div>}
      </Card>
    </>
  );
}
