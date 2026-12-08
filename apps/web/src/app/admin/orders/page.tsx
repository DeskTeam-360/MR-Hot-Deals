"use client";

import { orderBy, where, type Timestamp } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, ErrorText, PageTitle, Select, Table, statusTone, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { call } from "@/lib/firebase";
import { date, money } from "@/lib/format";
import { useCollection, usePaged } from "@/lib/hooks";

type Order = { userId: string; couponId: string; storeId: string; amount: number; status: string; createdAt?: Timestamp; stripePaymentIntentId?: string };

export default function OrdersPage() {
  const [status, setStatus] = useState("all");
  const { data, hasMore, loadMore, error: loadError } = usePaged<Order>(
    Col.orders, [...(status === "all" ? [] : [where("status", "==", status)]), orderBy("createdAt", "desc")], [status]);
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
          <Select style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option><option value="paid">Paid</option><option value="pending">Pending</option>
            <option value="failed">Failed</option><option value="refunded">Refunded</option>
          </Select>
          <Button variant="secondary" onClick={() => downloadCsv("orders.csv", ["Date", "Deal", "Store", "Amount", "Status", "Stripe payment"],
            data.map((o) => [o.createdAt?.toDate().toISOString(), title(o.couponId), store(o.storeId), o.amount / 100, o.status, o.stripePaymentIntentId]))}>Export CSV</Button>
        </>}
      >Orders</PageTitle>
      <Card>
        <ErrorText>{error ?? loadError}</ErrorText>
        <Table head={["Date", "Deal", "Store", "Buyer", "Amount", "Status", ""]} empty={!data.length}>
          {data.map((o) => (
            <tr key={o.id}>
              <td>{date(o.createdAt)}</td><td>{title(o.couponId)}</td><td>{store(o.storeId)}</td>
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
