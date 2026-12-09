"use client";

import { limit, orderBy, where, type Timestamp } from "firebase/firestore";
import { Card, PageTitle, Stat, Table } from "@/components/ui";
import type { CouponDoc } from "@/components/CouponForm";
import type { StoreDoc } from "@/components/StoreForm";
import { Onboarding } from "@/components/Onboarding";
import { Trends } from "@/components/Trends";
import { useAuth } from "@/lib/auth";
import { saving, useSales } from "@/lib/deals";
import { Col } from "@/lib/collections";
import { date, money } from "@/lib/format";
import { useCollection, useDoc } from "@/lib/hooks";

export default function MerchantDashboard() {
  const { storeId, role } = useAuth();
  const { data: store } = useDoc<StoreDoc>(storeId ? `${Col.stores}/${storeId}` : null);
  const { data: coupons } = useCollection<CouponDoc>(storeId ? Col.coupons : null, [where("storeId", "==", storeId)], [storeId]);
  const { data: recent } = useCollection<{ couponId: string; amountCredited: number; redeemedAt?: Timestamp }>(
    storeId ? Col.redemptions : null, [where("storeId", "==", storeId), orderBy("redeemedAt", "desc"), limit(10)], [storeId]);
  const { redeemed } = useSales(storeId);
  const savings = coupons.reduce((n, c) => n + (redeemed[c.id] ?? 0) * saving(c), 0);
  const title = (id: string) => coupons.find((c) => c.id === id)?.title ?? id;
  return (
    <>
      <PageTitle description="Your store at a glance.">{store?.name ?? "Dashboard"}</PageTitle>
      {store && <Onboarding store={store} />}
      <div className="mb-8 grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Stat label="Balance owed to you" value={money(store?.balance)} accent href="/merchant/payouts" />
        <Stat label="Live deals" value={coupons.filter((c) => c.status === "published").length} href="/merchant/coupons" />
        <Stat label="Waiting review" value={coupons.filter((c) => c.status === "pendingReview" || c.hasPendingChanges).length} href="/merchant/coupons" />
        <Stat label="Total redemptions" value={coupons.reduce((n, c) => n + (c.usedCount ?? 0), 0)} href="/merchant/redemptions" />
        <Stat label="Customer savings" value={money(savings)} />
      </div>
      {storeId && role === "merchant_owner" && <Trends storeId={storeId} />}
      <Card title="Recent redemptions">
        <Table head={["When", "Deal", "Credited"]} empty={!recent.length}>
          {recent.map((r) => <tr key={r.id}><td>{date(r.redeemedAt)}</td><td>{title(r.couponId)}</td><td>{money(r.amountCredited)}</td></tr>)}
        </Table>
      </Card>
    </>
  );
}
