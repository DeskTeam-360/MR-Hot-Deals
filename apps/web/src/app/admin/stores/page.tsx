"use client";

import { orderBy } from "firebase/firestore";
import Link from "next/link";
import { useState } from "react";
import { Badge, Input, PageTitle, Table, Card, statusTone } from "@/components/ui";
import type { StoreDoc } from "@/components/StoreForm";
import { Col } from "@/lib/collections";
import { money } from "@/lib/format";
import { useCollection } from "@/lib/hooks";

export default function StoresPage() {
  const { data } = useCollection<StoreDoc>(Col.stores, [orderBy("name")]);
  const [q, setQ] = useState("");
  const rows = data.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageTitle actions={<Link href="/admin/stores/new" className="rounded-md bg-[#D7092B] text-white px-3 py-1.5 text-sm">+ New store</Link>}>
        Stores
      </PageTitle>
      <Card>
        <Input placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs mb-3" />
        <Table head={["Name", "Status", "Owner", "Commission", "Balance", ""]} empty={!rows.length}>
          {rows.map((s) => (
            <tr key={s.id}>
              <td className="font-medium">{s.name}</td>
              <td><Badge tone={statusTone(s.status)}>{s.status ?? "—"}</Badge></td>
              <td>{s.ownerUid ? "Assigned" : <span className="text-amber-700">No owner</span>}</td>
              <td>{((s.commissionRate ?? 0.15) * 100).toFixed(1)}%</td>
              <td>{money(s.balance)}</td>
              <td className="text-right"><Link className="underline" href={`/admin/stores/${s.id}`}>Manage</Link></td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
