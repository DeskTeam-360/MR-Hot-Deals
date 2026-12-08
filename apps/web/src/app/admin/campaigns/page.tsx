"use client";

import { addDoc, collection, deleteDoc, doc, orderBy, Timestamp, updateDoc, where } from "firebase/firestore";
import { useState } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageTitle, Select, Table, useAction } from "@/components/ui";
import { ImageUpload } from "@/components/ImageUpload";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { date } from "@/lib/format";
import { useCollection, type WithId } from "@/lib/hooks";

type Campaign = {
  title: string; bannerUrl?: string | null; couponIds: string[]; audience: "all" | "newUser";
  order: number; startAt?: Timestamp | null; endAt?: Timestamp | null; isActive: boolean;
};
const empty = { title: "", bannerUrl: [] as string[], couponIds: [] as string[], audience: "all", order: "0", startAt: "", endAt: "", isActive: true };
const toLocal = (t?: Timestamp | null) => (t ? new Date(t.toMillis() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export default function CampaignsPage() {
  const { data } = useCollection<Campaign>(Col.campaigns, [orderBy("order")]);
  const { data: coupons } = useCollection<{ title: string; storeId: string }>(Col.coupons, [where("status", "==", "published")]);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [f, setF] = useState(empty);
  const { busy, error, run } = useAction();

  function edit(c?: WithId<Campaign>) {
    setEditing(c?.id ?? "new");
    setF(c ? { title: c.title, bannerUrl: c.bannerUrl ? [c.bannerUrl] : [], couponIds: c.couponIds, audience: c.audience,
      order: String(c.order), startAt: toLocal(c.startAt), endAt: toLocal(c.endAt), isActive: c.isActive } : empty);
  }
  async function save() {
    const data = {
      title: f.title, bannerUrl: f.bannerUrl[0] ?? null, couponIds: f.couponIds, audience: f.audience, order: Number(f.order),
      startAt: f.startAt ? Timestamp.fromDate(new Date(f.startAt)) : null, endAt: f.endAt ? Timestamp.fromDate(new Date(f.endAt)) : null,
      isActive: f.isActive,
    };
    if (editing === "new") await addDoc(collection(fb().db, Col.campaigns), data);
    else await updateDoc(doc(fb().db, Col.campaigns, editing!), data);
    setEditing(null);
  }

  return (
    <>
      <PageTitle actions={<Button onClick={() => edit()}>+ New campaign</Button>}>Campaigns</PageTitle>
      {editing && (
        <Card title={editing === "new" ? "New campaign" : "Edit campaign"}>
          <form className="grid md:grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            <Field label="Title"><Input required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="New User Special Treats" /></Field>
            <Field label="Audience">
              <Select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}>
                <option value="all">All users</option><option value="newUser">New users</option>
              </Select>
            </Field>
            <Field label="Starts"><Input type="datetime-local" value={f.startAt} onChange={(e) => setF({ ...f, startAt: e.target.value })} /></Field>
            <Field label="Ends"><Input type="datetime-local" value={f.endAt} onChange={(e) => setF({ ...f, endAt: e.target.value })} /></Field>
            <Field label="Order"><Input type="number" value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })} /></Field>
            <Field label="Active"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} /></Field>
            <Field label="Banner"><ImageUpload folder="campaigns" value={f.bannerUrl} onChange={(v) => setF({ ...f, bannerUrl: v })} /></Field>
            <Field label="Deals in this campaign (published only)">
              <div className="max-h-48 overflow-auto flex flex-col gap-1">
                {coupons.map((c) => (
                  <label key={c.id} className="text-sm flex items-center gap-1">
                    <input type="checkbox" checked={f.couponIds.includes(c.id)}
                      onChange={(e) => setF({ ...f, couponIds: e.target.checked ? [...f.couponIds, c.id] : f.couponIds.filter((x) => x !== c.id) })} />
                    {c.title}
                  </label>
                ))}
              </div>
            </Field>
            <div className="md:col-span-2 flex gap-2">
              <Button disabled={busy}>Save</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <ErrorText>{error}</ErrorText>
            </div>
          </form>
        </Card>
      )}
      <Card>
        <Table head={["Order", "Title", "Audience", "Deals", "Schedule", "Active", ""]} empty={!data.length}>
          {data.map((c) => (
            <tr key={c.id}>
              <td>{c.order}</td><td className="font-medium">{c.title}</td><td>{c.audience}</td><td>{c.couponIds.length}</td>
              <td className="text-xs">{date(c.startAt)} → {date(c.endAt)}</td>
              <td>{c.isActive ? <Badge tone="green">active</Badge> : <Badge>off</Badge>}</td>
              <td className="text-right whitespace-nowrap">
                <Button variant="ghost" onClick={() => edit(c)}>Edit</Button>{" "}
                <Button variant="danger" onClick={() => confirm("Delete campaign?") && run(() => deleteDoc(doc(fb().db, Col.campaigns, c.id)))}>Delete</Button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
