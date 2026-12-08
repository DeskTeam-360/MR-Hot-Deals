"use client";

import { where } from "firebase/firestore";
import Link from "next/link";
import { Badge, Card, PageTitle, Table, statusTone } from "@/components/ui";
import type { CouponDoc } from "@/components/CouponForm";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { money } from "@/lib/format";
import { useCollection } from "@/lib/hooks";

export default function MyDealsPage() {
  const { storeId, role } = useAuth();
  const { data } = useCollection<CouponDoc>(storeId ? Col.coupons : null, [where("storeId", "==", storeId)], [storeId]);
  return (
    <>
      <PageTitle actions={role === "merchant_owner" &&
        <Link href="/merchant/coupons/new" className="rounded-md bg-[#D7092B] text-white px-3 py-1.5 text-sm">+ New deal</Link>}>
        My Deals
      </PageTitle>
      <Card>
        <Table head={["Title", "Status", "Price", "Used", ""]} empty={!data.length}>
          {data.map((c) => (
            <tr key={c.id}>
              <td className="font-medium">{c.title}</td>
              <td>
                <Badge tone={statusTone(c.status)}>{c.status === "pendingReview" ? "in review" : c.status}</Badge>{" "}
                {c.hasPendingChanges && <Badge tone="amber">edit in review</Badge>}
              </td>
              <td>{c.price ? money(c.price) : "Free"}</td>
              <td>{c.usedCount ?? 0}{c.quota ? ` / ${c.quota}` : ""}</td>
              <td className="text-right"><Link className="underline" href={`/merchant/coupons/${c.id}`}>{role === "merchant_owner" ? "Edit" : "View"}</Link></td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
