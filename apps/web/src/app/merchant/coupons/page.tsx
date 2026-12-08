"use client";

import { where } from "firebase/firestore";
import Link from "next/link";
import { Badge, Card, LinkButton, PageTitle, Table, statusTone } from "@/components/ui";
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
        <LinkButton href="/merchant/coupons/new">+ New deal</LinkButton>}>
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
              <td className="text-right"><Link className="font-medium text-brand-600 hover:text-brand-800" href={`/merchant/coupons/${c.id}`}>{role === "merchant_owner" ? "Edit" : "View"}</Link></td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
