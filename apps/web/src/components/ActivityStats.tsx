"use client";

import { collection, getCountFromServer, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Stat } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { useDoc } from "@/lib/hooks";

/** Day id as the server buckets it (platform time zone), not the viewer's clock. */
const platformDay = (daysAgo = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date(Date.now() - daysAgo * 86_400_000));

/** Admin: how many people are using the apps right now. */
export function ActivityStats() {
  const today = platformDay();
  const { data: day } = useDoc<{ activeUsers?: number; activeStaff?: number; newUsers?: number }>(`${Col.statsDaily}/${today}`);
  const [recent, setRecent] = useState<{ week?: number; month?: number }>({});

  useEffect(() => {
    const count = (days: number) => getCountFromServer(query(collection(fb().db, Col.visits),
      where("kind", "==", "customer"), where("day", ">=", platformDay(days - 1)))).then((r) => r.data().count);
    Promise.all([count(7), count(30)]).then(([week, month]) => setRecent({ week, month })).catch(() => undefined);
  }, []);

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Activity</h2>
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <Stat label="Customers active today" value={day?.activeUsers ?? 0} />
        <Stat label="Active in 7 days" value={recent.week ?? "\u2014"} />
        <Stat label="Active in 30 days" value={recent.month ?? "\u2014"} />
        <Stat label="New sign-ups today" value={day?.newUsers ?? 0} />
        <Stat label="Merchant accounts today" value={day?.activeStaff ?? 0} />
      </div>
    </section>
  );
}
