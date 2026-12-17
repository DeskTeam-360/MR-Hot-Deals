"use client";

import { DateRange } from "@/components/DateRange";
import { lastDays, rangeWhere, type Range } from "@/lib/range";
import { doc, orderBy, serverTimestamp, updateDoc, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { Badge, Button, Card, ErrorText, Input, PageTitle, Select, statusTone, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { call, fb } from "@/lib/firebase";
import { date } from "@/lib/format";
import { useCollection } from "@/lib/hooks";

type Application = {
  businessName: string; contactName: string; email: string; phone?: string; website?: string;
  address?: string; city?: string; state?: string; zip?: string; description?: string;
  status: "submitted" | "approved" | "rejected"; createdAt?: Timestamp; rejectReason?: string; storeId?: string;
};

export default function ApplicationsPage() {
  const [filter, setFilter] = useState("submitted");
  const [range, setRange] = useState<Range>(() => lastDays(90));
  // Pending applications need an answer however old they are, so dates don't apply to them.
  const pending = filter === "submitted";
  const { data } = useCollection<Application>(Col.merchantApplications,
    pending ? [where("status", "==", "submitted")] : [...rangeWhere("createdAt", range), orderBy("createdAt", "desc")],
    [pending, range.from, range.to]);
  const rows = data.filter((a) => filter === "all" || a.status === filter)
    .sort((x, y) => (y.createdAt?.toMillis() ?? 0) - (x.createdAt?.toMillis() ?? 0));
  return (
    <>
      <PageTitle actions={
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto" }}>
          <option value="submitted">Pending</option><option value="approved">Approved</option>
          <option value="rejected">Rejected</option><option value="all">All</option>
        </Select>
      }>Merchant Applications</PageTitle>
      {!pending && <div className="mb-4"><DateRange value={range} onChange={setRange} initial="d90" /></div>}
      {!rows.length && <p className="text-zinc-500">No applications.</p>}
      {rows.map((a) => <ApplicationCard key={a.id} a={a} />)}
    </>
  );
}

function ApplicationCard({ a }: { a: Application & { id: string } }) {
  const [commission, setCommission] = useState("15");
  const [invite, setInvite] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  return (
    <Card title={a.businessName} actions={<Badge tone={statusTone(a.status)}>{a.status}</Badge>}>
      <dl className="grid md:grid-cols-2 gap-x-6 gap-y-1 text-sm">
        <div><dt className="inline text-zinc-500">Contact: </dt><dd className="inline">{a.contactName}</dd></div>
        <div><dt className="inline text-zinc-500">Email: </dt><dd className="inline">{a.email}</dd></div>
        <div><dt className="inline text-zinc-500">Phone: </dt><dd className="inline">{a.phone ?? "—"}</dd></div>
        <div><dt className="inline text-zinc-500">Website: </dt><dd className="inline">{a.website ?? "—"}</dd></div>
        <div className="md:col-span-2"><dt className="inline text-zinc-500">Address: </dt><dd className="inline">{[a.address, a.city, a.state, a.zip].filter(Boolean).join(", ") || "—"}</dd></div>
        <div className="md:col-span-2"><dt className="text-zinc-500">About:</dt><dd className="whitespace-pre-wrap">{a.description ?? "—"}</dd></div>
        <div><dt className="inline text-zinc-500">Submitted: </dt><dd className="inline">{date(a.createdAt)}</dd></div>
        {a.rejectReason && <div><dt className="inline text-zinc-500">Reject reason: </dt><dd className="inline">{a.rejectReason}</dd></div>}
      </dl>
      {a.status === "submitted" && (
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <span className="text-sm">Commission %</span>
          <Input type="number" className="w-24" value={commission} onChange={(e) => setCommission(e.target.value)} />
          <Button disabled={busy} onClick={() => run(async () => {
            const r = await call<{ inviteLink: string }>("approveApplication", { applicationId: a.id, commissionRate: Number(commission) / 100 });
            setInvite(r.inviteLink);
          })}>Approve & create store</Button>
          <Button variant="danger" disabled={busy} onClick={() => {
            const reason = prompt("Reason for rejection?");
            if (reason) run(() => updateDoc(doc(fb().db, Col.merchantApplications, a.id), { status: "rejected", rejectReason: reason, reviewedAt: serverTimestamp() }));
          }}>Reject</Button>
        </div>
      )}
      {invite && <p className="text-sm mt-2 break-all">Store created. Send this set-password link to the owner: <a className="font-medium text-brand-600 hover:text-brand-800" href={invite}>{invite}</a></p>}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
