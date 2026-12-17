"use client";

import { CustomerCoupons } from "@/components/CustomerCoupons";
import { COUPON_TABS, Tabs, type CouponTab } from "@/components/Tabs";
import { DateRange } from "@/components/DateRange";
import { ALL_TIME, inRange, type Range } from "@/lib/range";
import { orderBy, type Timestamp } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, ErrorText, LinkButton, PageTitle, Select, Table, statusTone, useAction } from "@/components/ui";
import type { CouponDoc } from "@/components/CouponForm";
import { Col } from "@/lib/collections";
import { moveToTrash } from "@/lib/trash";
import { money } from "@/lib/format";
import { isDeleted, notDeleted } from "@/lib/stores";
import { useCollection } from "@/lib/hooks";

export default function CouponsPage() {
  const [tab, setTab] = useState<CouponTab>("deals");
  const { busy, error, run } = useAction();
  const [filter, setFilter] = useState("review");
  const [storeId, setStoreId] = useState("all");
  const [range, setRange] = useState<Range>(ALL_TIME);
  const { data } = useCollection<CouponDoc & { createdAt?: Timestamp }>(Col.coupons, [orderBy("createdAt", "desc")]);
  const { data: stores } = useCollection<{ name: string }>(Col.stores);
  const storeName = (id: string) => stores.find((s) => s.id === id)?.name ?? id;
  const rows = data.filter((c) => !isDeleted(stores.find((s) => s.id === c.storeId)) && (storeId === "all" || c.storeId === storeId) && inRange(c.createdAt, range)).filter((c) =>
    filter === "review" ? c.status === "pendingReview" || c.hasPendingChanges : filter === "all" || c.status === filter);

  return (
    <>
      <PageTitle actions={<>
        <Select value={storeId} onChange={(e) => setStoreId(e.target.value)} style={{ width: "auto" }} aria-label="Store">
          <option value="all">All stores</option>
          {notDeleted(stores).sort((x, y) => x.name.localeCompare(y.name)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        {tab === "deals" && <Select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto" }}>
          <option value="review">Needs review</option><option value="published">Published</option>
          <option value="draft">Draft</option><option value="rejected">Rejected</option>
          <option value="ended">Ended</option><option value="all">All</option>
        </Select>}
        <LinkButton href="/admin/coupons/new">+ New deal</LinkButton>
      </>}>Coupons</PageTitle>
      <Tabs value={tab} onChange={setTab} items={COUPON_TABS} />
      {tab !== "deals" ? <CustomerCoupons admin redeemed={tab === "redeemed"} storeId={storeId === "all" ? undefined : storeId} /> : <>
      <div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-sm text-zinc-500">Created</span><DateRange value={range} onChange={setRange} /></div>
      <ErrorText>{error}</ErrorText>
      <Card>
        <Table head={["Title", "Store", "Status", "Price", "Used", ""]} empty={!rows.length}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="font-medium">{c.title}</td>
              <td>{storeName(c.storeId)}</td>
              <td><Badge tone={statusTone(c.status)}>{c.status}</Badge> {c.hasPendingChanges && <Badge tone="amber">edit pending</Badge>}</td>
              <td>{c.price ? money(c.price) : "Free"}</td>
              <td>{c.usedCount ?? 0}{c.quota ? ` / ${c.quota}` : ""}</td>
              <td className="whitespace-nowrap text-right">
                <Link className="font-medium text-brand-600 hover:text-brand-800" href={`/admin/coupons/${c.id}`}>Open</Link>{" "}
                <Button variant="danger" disabled={busy} onClick={() => confirm(`Move "${c.title}" to trash? It disappears from the app, and customers holding it cannot use it until you restore it.`) && run(() => moveToTrash("deal", `${c.title} \u00b7 ${storeName(c.storeId)}`, `${Col.coupons}/${c.id}`, c))}>Trash</Button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      </>}
    </>
  );
}
