"use client";

import { orderBy, where } from "firebase/firestore";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Card, Input, LinkButton, PageTitle, Select, Table, statusTone } from "@/components/ui";
import type { LocationDoc } from "@/components/LocationsManager";
import type { StoreDoc } from "@/components/StoreForm";
import type { StorePoint } from "@/components/StoresMap";
import { Col } from "@/lib/collections";
import { money } from "@/lib/format";
import { useCollection, useCollectionGroup } from "@/lib/hooks";

const StoresMap = dynamic(() => import("@/components/StoresMap"), {
  ssr: false,
  loading: () => <div className="h-[420px] rounded-md border bg-zinc-100 grid place-items-center text-sm text-zinc-500">Loading map…</div>,
});

export default function StoresPage() {
  const { data: stores } = useCollection<StoreDoc>(Col.stores, [orderBy("name")]);
  const { data: locations } = useCollectionGroup<LocationDoc>(Col.locations);
  const { data: liveCoupons } = useCollection<{ storeId: string }>(Col.coupons, [where("status", "==", "published")]);
  const [q, setQ] = useState("");
  const [showMap, setShowMap] = useState(true);
  const [publish, setPublish] = useState("all");

  const rows = useMemo(
    () => stores.filter((s) => s.name.toLowerCase().includes(q.toLowerCase()) && (publish === "all" || !!s.canPublish === (publish === "yes"))),
    [stores, q, publish]);

  const liveByStore = useMemo(() => {
    const m = new Map<string, number>();
    liveCoupons.forEach((c) => m.set(c.storeId, (m.get(c.storeId) ?? 0) + 1));
    return m;
  }, [liveCoupons]);

  const locCount = useMemo(() => {
    const m = new Map<string, number>();
    locations.forEach((l) => m.set(l.parentId, (m.get(l.parentId) ?? 0) + 1));
    return m;
  }, [locations]);

  const points: StorePoint[] = useMemo(() => {
    const visible = new Map(rows.map((s) => [s.id, s]));
    return locations
      .filter((l) => visible.has(l.parentId) && !l.needsCoordinates && !(l.lat === 0 && l.lng === 0))
      .map((l) => {
        const s = visible.get(l.parentId)!;
        return {
          key: `${l.parentId}/${l.id}`,
          storeId: s.id,
          storeName: s.name,
          status: s.status,
          logoUrl: s.logoUrl,
          tags: s.tags,
          phone: s.phone,
          label: l.label,
          address: [l.address, l.city, l.state, l.zip].filter(Boolean).join(", "),
          lat: l.lat,
          lng: l.lng,
          liveDeals: liveByStore.get(s.id) ?? 0,
          href: `/admin/stores/${s.id}`,
        };
      });
  }, [rows, locations, liveByStore]);

  const missing = rows.filter((s) => !points.some((p) => p.storeId === s.id)).length;

  return (
    <>
      <PageTitle actions={<LinkButton href="/admin/stores/new">+ New store</LinkButton>}>
        Stores
      </PageTitle>
      <Card
        title={`Map (${points.length} locations)`}
        actions={<button className="text-sm font-medium text-zinc-600 hover:text-brand-700" onClick={() => setShowMap((v) => !v)}>{showMap ? "Hide map" : "Show map"}</button>}
      >
        {showMap && <StoresMap points={points} />}
        <div className="flex flex-wrap gap-4 mt-2 text-xs text-zinc-600">
          <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-brand-600 mr-1" />approved</span>
          <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-600 mr-1" />pending</span>
          <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-gray-500 mr-1" />suspended</span>
          {missing > 0 && <span className="text-amber-700">{missing} store(s) have no location with coordinates</span>}
        </div>
      </Card>
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search stores… (filters the map too)" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
        <Select value={publish} onChange={(e) => setPublish(e.target.value)} style={{ width: "auto" }}>
          <option value="all">All stores</option><option value="yes">Can publish</option><option value="no">Cannot publish yet</option>
        </Select>
        </div>
        <Table head={["Name", "Status", "Publishing", "Owner", "Locations", "Live deals", "Commission", "Balance", ""]} empty={!rows.length}>
          {rows.map((s) => (
            <tr key={s.id}>
              <td className="font-medium">{s.name}</td>
              <td><Badge tone={statusTone(s.status)}>{s.status ?? "—"}</Badge></td>
              <td><Badge tone={s.canPublish ? "green" : "amber"}>{s.canPublish ? "allowed" : "not yet"}</Badge></td>
              <td>{s.ownerUid ? "Assigned" : <span className="text-amber-700">No owner</span>}</td>
              <td>{locCount.get(s.id) ?? 0}</td>
              <td>{liveByStore.get(s.id) ?? 0}</td>
              <td>{((s.commissionRate ?? 0.15) * 100).toFixed(1)}%</td>
              <td>{money(s.balance)}</td>
              <td className="text-right"><Link className="font-medium text-brand-600 hover:text-brand-800" href={`/admin/stores/${s.id}`}>Manage</Link></td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
