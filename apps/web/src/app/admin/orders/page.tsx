"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, inRange, rangeWhere, type Range } from "@/lib/range";
import { orderBy, where, type Timestamp } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, ErrorText, PageTitle, Select, Table, statusTone, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { call } from "@/lib/firebase";
import { date, money } from "@/lib/format";
import { useCollection, usePaged } from "@/lib/hooks";

const orderNo = (id: string) => `MH-${id.slice(0, 6).toUpperCase()}`;

type Order = { userId: string; couponId: string; storeId: string; amount: number; status: string; createdAt?: Timestamp; stripePaymentIntentId?: string };

export default function OrdersPage() {
  const [status, setStatus] = useState("all");
  const [storeId, setStoreId] = useState("all");
  const [range, setRange] = useState<Range>(ALL_TIME);
  const all = usePaged<Order>(
    storeId === "all" ? Col.orders : null,
    [...(status === "all" ? [] : [where("status", "==", status)]), ...rangeWhere("createdAt", range), orderBy("createdAt", "desc")], [status, storeId, range.from, range.to]);
  // One store: load all of its orders and filter/sort here (needs no composite index).
  const one = useCollection<Order>(storeId === "all" ? null : Col.orders, [where("storeId", "==", storeId)], [storeId]);
  const data = storeId === "all" ? all.data : one.data
    .filter((o) => (status === "all" || o.status === status) && inRange(o.createdAt, range))
    .sort((x, y) => (y.createdAt?.toMillis() ?? 0) - (x.createdAt?.toMillis() ?? 0));
  const loadError = storeId === "all" ? all.error : one.error;
  const hasMore = storeId === "all" && all.hasMore;
  const loadMore = all.loadMore;
  const paidTotal = data.filter((o) => o.status === "paid").reduce((n, o) => n + o.amount, 0);
  const { data: coupons } = useCollection<{ title: string }>(Col.coupons);
  const { data: stores } = useCollection<{ name: string }>(Col.stores);
  const { busy, error, run } = useAction();
  const title = (id: string) => coupons.find((c) => c.id === id)?.title ?? id;
  const store = (id: string) => stores.find((s) => s.id === id)?.name ?? id;

  return (
    <>
      <PageTitle
        description="Coupon purchases. Only coupons that were never redeemed can be refunded."
        actions={<>
          <Select style={{ width: "auto" }} value={storeId} onChange={(e) => setStoreId(e.target.value)} aria-label="Store">
            <option value="all">All stores</option>
            {[...stores].sort((x, y) => x.name.localeCompare(y.name)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Select style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option><option value="paid">Paid</option><option value="pending">Pending</option>
            <option value="failed">Failed</option><option value="refunded">Refunded</option>
          </Select>
          <Button variant="secondary" onClick={() => downloadCsv("orders.csv", ["Order", "Date", "Deal", "Store", "Amount", "Status", "Stripe payment"],
            data.map((o) => [orderNo(o.id), o.createdAt?.toDate().toISOString(), title(o.couponId), store(o.storeId), o.amount / 100, o.status, o.stripePaymentIntentId]))}>Export CSV</Button>
        </>}
      >Orders</PageTitle>
      <div className="mb-4"><DateRange value={range} onChange={setRange} /></div>
      <Card description={`${data.length}${hasMore ? "+" : ""} order(s) · paid ${money(paidTotal)}`} title={storeId === "all" ? "All stores" : store(storeId)}>
        <ErrorText>{error ?? loadError}</ErrorText>
        <Table head={["Order", "Date", "Deal", "Store", "Buyer", "Amount", "Status", ""]} empty={!data.length}>
          {data.map((o) => (
            <tr key={o.id}>
              <td className="font-mono text-xs">{orderNo(o.id)}</td><td>{date(o.createdAt)}</td><td>{title(o.couponId)}</td><td>{store(o.storeId)}</td>
              <td><Link className="font-medium text-brand-600 hover:text-brand-800" href={`/admin/users/${o.userId}`}>View</Link></td>
              <td>{money(o.amount)}</td>
              <td><Badge tone={statusTone(o.status)}>{o.status}</Badge></td>
              <td className="text-right">
                {o.status === "paid" && (
                  <Button variant="danger" disabled={busy} onClick={() => {
                    const reason = prompt(`Refund ${money(o.amount)} to the buyer? This sends money back through Stripe and cannot be undone.\n\nEnter a reason to confirm:`);
                    if (reason) run(() => call("adminRefundOrder", { orderId: o.id, reason }));
                  }}>Refund</Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
        {hasMore && <div className="pt-3 text-center"><Button variant="secondary" onClick={loadMore}>Load more</Button></div>}
      </Card>
    </>
  );
}
