"use client";

import { CustomerCoupons } from "@/components/CustomerCoupons";
import { COUPON_TABS, Tabs, type CouponTab } from "@/components/Tabs";
import { DateRange } from "@/components/DateRange";
import { ALL_TIME, inRange, type Range } from "@/lib/range";
import { where, type Timestamp } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { Badge, Card, LinkButton, PageTitle, Table, statusTone } from "@/components/ui";
import type { CouponDoc } from "@/components/CouponForm";
import { useAuth } from "@/lib/auth";
import { PriceCell, SoldCell, useSales } from "@/lib/deals";
import { Col } from "@/lib/collections";
import { useCollection } from "@/lib/hooks";

export default function MyDealsPage() {
  const { storeId, role } = useAuth();
  const [tab, setTab] = useState<CouponTab>("deals");
  const [range, setRange] = useState<Range>(ALL_TIME);
  const { data: all } = useCollection<CouponDoc & { createdAt?: Timestamp }>(storeId ? Col.coupons : null, [where("storeId", "==", storeId)], [storeId]);
  const { sold, redeemed } = useSales(storeId);
  const data = all.filter((c) => inRange(c.createdAt, range));
  return (
    <>
      <PageTitle actions={role === "merchant_owner" &&
        <LinkButton href="/merchant/coupons/new">+ New deal</LinkButton>}>
        My Deals
      </PageTitle>
      <Tabs value={tab} onChange={setTab} items={COUPON_TABS} />
      {tab !== "deals" ? storeId && <CustomerCoupons redeemed={tab === "redeemed"} storeId={storeId} /> : <>
      <div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-sm text-zinc-500">Created</span><DateRange value={range} onChange={setRange} /></div>
      <Card>
        <Table head={["Title", "Status", "Price", "Sold", "Redeemed", ""]} empty={!data.length}>
          {data.map((c) => (
            <tr key={c.id}>
              <td className="font-medium">{c.title}</td>
              <td>
                <Badge tone={statusTone(c.status)}>{c.status === "pendingReview" ? "in review" : c.status}</Badge>{" "}
                {c.hasPendingChanges && <Badge tone="amber">edit in review</Badge>}
              </td>
              <td><PriceCell price={c.price} faceValue={c.faceValue} /></td>
              <td><SoldCell sold={sold[c.id] ?? 0} quota={c.quota} /></td>
              <td>{redeemed[c.id] ?? c.usedCount ?? 0}</td>
              <td className="text-right"><Link className="font-medium text-brand-600 hover:text-brand-800" href={`/merchant/coupons/${c.id}`}>{role === "merchant_owner" ? "Edit" : "View"}</Link></td>
            </tr>
          ))}
        </Table>
      </Card>
      </>}
    </>
  );
}
