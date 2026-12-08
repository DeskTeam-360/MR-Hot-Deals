"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, rangeWhere, type Range } from "@/lib/range";
import { orderBy, where, type Timestamp } from "firebase/firestore";
import { useState } from "react";
import { Button, Card, PageTitle, Table } from "@/components/ui";
import type { LocationDoc } from "@/components/LocationsManager";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { date, money } from "@/lib/format";
import { useCollection, usePaged } from "@/lib/hooks";

type Redemption = { couponId: string; locationId: string; staffUid: string; amountCredited: number; redeemedAt?: Timestamp };

export default function RedemptionsPage() {
  const { storeId } = useAuth();
  const [range, setRange] = useState<Range>(ALL_TIME);
  const { data, hasMore, loadMore } = usePaged<Redemption>(storeId ? Col.redemptions : null,
    [where("storeId", "==", storeId), ...rangeWhere("redeemedAt", range), orderBy("redeemedAt", "desc")], [storeId, range.from, range.to]);
  const { data: coupons } = useCollection<{ title: string }>(storeId ? Col.coupons : null, [where("storeId", "==", storeId)], [storeId]);
  const { data: locations } = useCollection<LocationDoc>(storeId ? `${Col.stores}/${storeId}/${Col.locations}` : null, [], [storeId]);
  const { data: team } = useCollection<{ displayName?: string; email?: string }>(storeId ? Col.merchantUsers : null, [where("storeId", "==", storeId)], [storeId]);
  const find = <T extends { id: string }>(arr: T[], id: string) => arr.find((x) => x.id === id);

  return (
    <>
      <PageTitle actions={<DateRange value={range} onChange={setRange} />}>Redemptions</PageTitle>
      <Card>
        <Table head={["When", "Deal", "Location", "Staff", "Credited"]} empty={!data.length}>
          {data.map((r) => {
            const loc = find(locations, r.locationId);
            const staff = find(team, r.staffUid);
            return (
              <tr key={r.id}>
                <td>{date(r.redeemedAt)}</td>
                <td>{find(coupons, r.couponId)?.title ?? r.couponId}</td>
                <td>{loc ? loc.label ?? loc.address : r.locationId}</td>
                <td>{staff?.displayName ?? staff?.email ?? r.staffUid}</td>
                <td>{money(r.amountCredited)}</td>
              </tr>
            );
          })}
        </Table>
        {hasMore && <div className="pt-3 text-center"><Button variant="secondary" onClick={loadMore}>Load more</Button></div>}
      </Card>
    </>
  );
}
