"use client";

import { collection, getCountFromServer, query, where, type QueryConstraint } from "firebase/firestore";
import { useEffect, useState } from "react";
import { ActivityStats } from "@/components/ActivityStats";
import { Trends } from "@/components/Trends";
import { PageTitle, Stat } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";

type S = { label: string; col: string; where?: QueryConstraint[]; href?: string; accent?: boolean };
const GROUPS: { title: string; stats: S[] }[] = [
  {
    title: "Needs attention",
    stats: [
      { label: "Pending applications", col: Col.merchantApplications, where: [where("status", "==", "submitted")], href: "/admin/applications", accent: true },
      { label: "Coupons to review", col: Col.coupons, where: [where("status", "==", "pendingReview")], href: "/admin/coupons", accent: true },
      { label: "Edits to review", col: Col.coupons, where: [where("hasPendingChanges", "==", true)], href: "/admin/coupons", accent: true },
    ],
  },
  {
    title: "Marketplace",
    stats: [
      { label: "Active stores", col: Col.stores, where: [where("status", "==", "approved")], href: "/admin/stores" },
      { label: "Published deals", col: Col.coupons, where: [where("status", "==", "published")], href: "/admin/coupons" },
      { label: "App profiles", col: Col.users, href: "/admin/users" },
      { label: "Redemptions", col: Col.redemptions },
      { label: "Paid orders", col: Col.orders, where: [where("status", "==", "paid")] },
    ],
  },
];
const ALL = GROUPS.flatMap((g) => g.stats);

export default function AdminDashboard() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    ALL.forEach((s) =>
      getCountFromServer(query(collection(fb().db, s.col), ...(s.where ?? [])))
        .then((r) => setCounts((c) => ({ ...c, [s.label]: r.data().count })))
        .catch(() => undefined),
    );
  }, []);
  return (
    <>
      <PageTitle description="Overview of the Mr. Hot Deals marketplace.">Dashboard</PageTitle>
      {GROUPS.map((g) => (
        <section key={g.title} className="mb-8">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">{g.title}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {g.stats.map((s) => (
              <Stat key={s.label} label={s.label} href={s.href} accent={s.accent && (counts[s.label] ?? 0) > 0}
                value={counts[s.label] ?? <span className="text-zinc-300">—</span>} />
            ))}
          </div>
        </section>
      ))}
      <ActivityStats />
      <Trends />
    </>
  );
}
