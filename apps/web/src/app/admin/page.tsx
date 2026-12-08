"use client";

import { collection, getCountFromServer, query, where, type QueryConstraint } from "firebase/firestore";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, PageTitle } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";

const STATS: { label: string; col: string; where?: QueryConstraint[]; href?: string }[] = [
  { label: "Pending applications", col: Col.merchantApplications, where: [where("status", "==", "submitted")], href: "/admin/applications" },
  { label: "Coupons to review", col: Col.coupons, where: [where("status", "==", "pendingReview")], href: "/admin/coupons" },
  { label: "Edits to review", col: Col.coupons, where: [where("hasPendingChanges", "==", true)], href: "/admin/coupons" },
  { label: "Active stores", col: Col.stores, where: [where("status", "==", "approved")], href: "/admin/stores" },
  { label: "Published deals", col: Col.coupons, where: [where("status", "==", "published")] },
  { label: "Users", col: Col.users },
  { label: "Redemptions (all time)", col: Col.redemptions },
  { label: "Paid orders", col: Col.orders, where: [where("status", "==", "paid")] },
];

export default function AdminDashboard() {
  const [counts, setCounts] = useState<(number | null)[]>(STATS.map(() => null));
  useEffect(() => {
    STATS.forEach((s, i) =>
      getCountFromServer(query(collection(fb().db, s.col), ...(s.where ?? [])))
        .then((r) => setCounts((c) => c.map((v, j) => (j === i ? r.data().count : v))))
        .catch(() => undefined),
    );
  }, []);
  return (
    <>
      <PageTitle>Dashboard</PageTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {STATS.map((s, i) => {
          const body = (
            <Card>
              <div className="text-sm text-neutral-500">{s.label}</div>
              <div className="text-3xl font-bold">{counts[i] ?? "…"}</div>
            </Card>
          );
          return s.href ? <Link key={s.label} href={s.href}>{body}</Link> : <div key={s.label}>{body}</div>;
        })}
      </div>
    </>
  );
}
