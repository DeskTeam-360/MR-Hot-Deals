"use client";

import { limit, orderBy, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { DateRange } from "./DateRange";
import { Badge, Card, ErrorText, Table } from "./ui";
import { Col } from "@/lib/collections";
import { date } from "@/lib/format";
import { useCollection } from "@/lib/hooks";
import { ALL_TIME, rangeWhere, type Range } from "@/lib/range";

type Owned = { userId: string; couponId: string; storeId: string; status: string; acquiredAt?: Timestamp; redeemedAt?: Timestamp | null };
const MAX = 500;

/**
 * Coupons held by customers, split by whether they have been used.
 * `redeemedAt` decides: reusable coupons stay "active" after a redemption.
 */
export function CustomerCoupons({ redeemed, storeId, admin }: { redeemed: boolean; storeId?: string; admin?: boolean }) {
  const [range, setRange] = useState<Range>(ALL_TIME);
  const { data, error } = useCollection<Owned>(
    Col.userCoupons,
    [...(storeId ? [where("storeId", "==", storeId)] : []), ...rangeWhere("acquiredAt", range), orderBy("acquiredAt", "desc"), limit(MAX)],
    [storeId, range.from, range.to],
  );
  const { data: coupons } = useCollection<{ title: string }>(Col.coupons, storeId ? [where("storeId", "==", storeId)] : [], [storeId]);
  const { data: stores } = useCollection<{ name: string }>(admin ? Col.stores : null);
  // Only admins may read customer profiles.
  const { data: users } = useCollection<{ name?: string; displayName?: string; email?: string }>(admin ? Col.users : null);

  const rows = data.filter((c) => (redeemed ? !!c.redeemedAt : !c.redeemedAt && c.status === "active"));
  const customer = (id: string) => { const u = users.find((x) => x.id === id); return u?.name || u?.displayName || u?.email || id; };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2"><span className="text-sm text-zinc-500">Claimed or bought</span><DateRange value={range} onChange={setRange} /></div>
      <ErrorText>{error}</ErrorText>
      <Card title={`${rows.length} coupon${rows.length === 1 ? "" : "s"}`} description={data.length === MAX ? `From the latest ${MAX}. Narrow the date range to see older ones.` : undefined}>
        <Table head={["Deal", ...(admin ? ["Store", "Customer"] : []), "Claimed", redeemed ? "Redeemed" : "Status"]} empty={!rows.length}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td className="font-medium">{coupons.find((x) => x.id === c.couponId)?.title ?? c.couponId}</td>
              {admin && <td>{stores.find((s) => s.id === c.storeId)?.name ?? c.storeId}</td>}
              {admin && <td>{customer(c.userId)}</td>}
              <td>{date(c.acquiredAt)}</td>
              <td>{redeemed ? date(c.redeemedAt ?? undefined) : <Badge tone="amber">not redeemed</Badge>}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
