"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, endOf, startOf, type Range } from "@/lib/range";
import { addDoc, collection, deleteDoc, doc, orderBy, Timestamp, updateDoc, where } from "firebase/firestore";
import { useState } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageTitle, Select, Table, useAction } from "@/components/ui";
import { DealPicker } from "@/components/DealPicker";
import { ImageUpload } from "@/components/ImageUpload";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { date } from "@/lib/format";
import { useCollection, type WithId } from "@/lib/hooks";

type Campaign = {
  title: string; bannerUrl?: string | null; couponIds: string[]; audience: "all" | "newUser";
  order: number; startAt?: Timestamp | null; endAt?: Timestamp | null; isActive: boolean; deletedAt?: Timestamp | null;
};

type Tab = "active" | "scheduled" | "draft" | "ended" | "trash";
const TABS: Record<Tab, string> = { active: "Active", scheduled: "Scheduled", draft: "Draft", ended: "Ended", trash: "Trash" };
const TONE = { active: "green", scheduled: "amber", draft: "neutral", ended: "neutral", trash: "red" } as const;

/** Status is derived, so a campaign moves to Active / Ended on its own as dates pass. */
function statusOf(c: Campaign, now = Date.now()): Tab {
  if (c.deletedAt) return "trash";
  if (c.endAt && c.endAt.toMillis() <= now) return "ended";
  if (!c.isActive) return "draft";
  if (c.startAt && c.startAt.toMillis() > now) return "scheduled";
  return "active";
}
const empty = { title: "", bannerUrl: [] as string[], couponIds: [] as string[], audience: "all", order: "0", startAt: "", endAt: "", isActive: true };
const toLocal = (t?: Timestamp | null) => (t ? new Date(t.toMillis() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export default function CampaignsPage() {
  const { data } = useCollection<Campaign>(Col.campaigns, [orderBy("order")]);
  const { data: coupons } = useCollection<{ title: string; storeId: string }>(Col.coupons, [where("status", "==", "published")]);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [f, setF] = useState(empty);
  const { busy, error, run } = useAction();
  const [tab, setTab] = useState<Tab>("active");
  const [range, setRange] = useState<Range>(ALL_TIME);
  // A campaign matches when its running period overlaps the chosen dates (open ends allowed).
  const overlaps = (c: Campaign) => {
    const from = startOf(range), to = endOf(range);
    return (!from || !c.endAt || c.endAt.toDate() >= from) && (!to || !c.startAt || c.startAt.toDate() <= to);
  };
  const rows = data.filter((c) => statusOf(c) === tab && overlaps(c));
  const patch = (id: string, v: Record<string, unknown>) => run(() => updateDoc(doc(fb().db, Col.campaigns, id), v));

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
            <Field label="Publish" group hint="Unchecked = saved as draft. A future start date = scheduled.">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />Published</label>
            </Field>
            <Field label="Banner"><ImageUpload spec="banner" folder="campaigns" value={f.bannerUrl} onChange={(v) => setF({ ...f, bannerUrl: v })} /></Field>
            <DealPicker label="Deals in this campaign (published only)" deals={coupons} value={f.couponIds} onChange={(couponIds) => setF({ ...f, couponIds })} />
            <div className="md:col-span-2 flex gap-2">
              <Button disabled={busy}>Save</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <ErrorText>{error}</ErrorText>
            </div>
          </form>
        </Card>
      )}
      <div className="mb-4 flex flex-wrap gap-1 border-b border-zinc-200">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-zinc-500 hover:text-zinc-800"}`}>
            {TABS[t]} <span className="ml-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">{data.filter((c) => statusOf(c) === t).length}</span>
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-sm text-zinc-500">Running between</span><DateRange value={range} onChange={setRange} /></div>
      {!editing && <ErrorText>{error}</ErrorText>}
      <Card>
        <Table head={["Banner", "Title", "Audience", "Deals", "Schedule", "Status", ""]} empty={!rows.length}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="w-40">
                {c.bannerUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={c.bannerUrl} alt="" className="aspect-[3/1] w-32 rounded-md object-cover ring-1 ring-zinc-200" />
                  : <div className="grid aspect-[3/1] w-32 place-items-center rounded-md bg-zinc-100 text-xs text-zinc-400">No banner</div>}
              </td>
              <td><div className="font-medium text-zinc-900">{c.title}</div><div className="text-xs text-zinc-500">Order {c.order}</div></td>
              <td>{c.audience === "newUser" ? "New users" : "All users"}</td>
              <td>{c.couponIds.length}</td>
              <td className="text-xs">{date(c.startAt)} → {date(c.endAt)}</td>
              <td><Badge tone={TONE[statusOf(c)]}>{TABS[statusOf(c)]}</Badge></td>
              <td className="text-right whitespace-nowrap">
                {tab === "trash" ? <>
                  <Button variant="secondary" disabled={busy} onClick={() => patch(c.id, { deletedAt: null })}>Restore</Button>{" "}
                  <Button variant="danger" disabled={busy} onClick={() => confirm(`Delete "${c.title}" permanently? This cannot be undone.`) && run(() => deleteDoc(doc(fb().db, Col.campaigns, c.id)))}>Delete forever</Button>
                </> : <>
                  <Button variant="secondary" onClick={() => edit(c)}>Edit</Button>{" "}
                  {/* isActive off too, so the app never shows a trashed campaign. */}
                  <Button variant="danger" disabled={busy} onClick={() => patch(c.id, { deletedAt: Timestamp.now(), isActive: false })}>Trash</Button>
                </>}
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
