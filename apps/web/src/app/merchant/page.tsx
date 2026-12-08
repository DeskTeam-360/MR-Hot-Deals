"use client";

import { limit, orderBy, where, type Timestamp } from "firebase/firestore";
import { Card, PageTitle, Table } from "@/components/ui";
import type { CouponDoc } from "@/components/CouponForm";
import type { StoreDoc } from "@/components/StoreForm";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { date, money } from "@/lib/format";
import { useCollection, useDoc } from "@/lib/hooks";

export default function MerchantDashboard() {
  const { storeId } = useAuth();
  const { data: store } = useDoc<StoreDoc>(storeId ? `${Col.stores}/${storeId}` : null);
  const { data: coupons } = useCollection<CouponDoc>(storeId ? Col.coupons : null, [where("storeId", "==", storeId)], [storeId]);
  const { data: recent } = useCollection<{ couponId: string; amountCredited: number; redeemedAt?: Timestamp }>(
    storeId ? Col.redemptions : null, [where("storeId", "==", storeId), orderBy("redeemedAt", "desc"), limit(10)], [storeId]);
  const title = (id: string) => coupons.find((c) => c.id === id)?.title ?? id;
  const stat = (label: string, value: string | number) => (
    <Card><div className="text-sm text-neutral-500">{label}</div><div className="text-3xl font-bold">{value}</div></Card>
  );
  return (
    <>
      <PageTitle>{store?.name ?? "Dashboard"}</PageTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stat("Balance owed to you", money(store?.balance))}
        {stat("Live deals", coupons.filter((c) => c.status === "published").length)}
        {stat("Waiting review", coupons.filter((c) => c.status === "pendingReview" || c.hasPendingChanges).length)}
        {stat("Total redemptions", coupons.reduce((n, c) => n + (c.usedCount ?? 0), 0))}
      </div>
      <Card title="Recent redemptions">
        <Table head={["When", "Deal", "Credited"]} empty={!recent.length}>
          {recent.map((r) => <tr key={r.id}><td>{date(r.redeemedAt)}</td><td>{title(r.couponId)}</td><td>{money(r.amountCredited)}</td></tr>)}
        </Table>
      </Card>
    </>
  );
}
