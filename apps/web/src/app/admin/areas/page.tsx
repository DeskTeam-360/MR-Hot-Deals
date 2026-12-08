"use client";

import { addDoc, collection, deleteDoc, doc, orderBy, updateDoc } from "firebase/firestore";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { LocationDoc } from "@/components/LocationsManager";
import { Badge, Button, Card, ErrorText, Field, Input, PageTitle, Table, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { geocode, haversineKm, parseLatLng } from "@/lib/geo";
import { useCollection, useCollectionGroup, type WithId } from "@/lib/hooks";

const AreaMap = dynamic(() => import("@/components/AreaMap"), { ssr: false, loading: () => <div className="h-[360px] rounded-lg bg-zinc-100" /> });

type Area = { name: string; lat: number; lng: number; radiusKm: number; order: number; isActive: boolean };
const empty = { name: "", coords: "", radiusKm: "40", order: "0", isActive: true };

export default function AreasPage() {
  const { data: areas } = useCollection<Area>(Col.areas, [orderBy("order")]);
  const { data: locations } = useCollectionGroup<LocationDoc>(Col.locations);
  const { data: stores } = useCollection<{ name: string }>(Col.stores);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [f, setF] = useState(empty);
  const { busy, error, run } = useAction();

  const center = parseLatLng(f.coords);
  const placed = locations.filter((l) => !(l.lat === 0 && l.lng === 0))
    .map((l) => ({ key: l.id, storeId: l.parentId, lat: l.lat, lng: l.lng, name: stores.find((s) => s.id === l.parentId)?.name ?? "Store" }));
  const inside = (a: { lat: number; lng: number }, km: number) => new Set(placed.filter((p) => haversineKm(a, p) <= km).map((p) => p.storeId)).size;
  const setCoords = (p: { lat: number; lng: number }) => setF((prev) => ({ ...prev, coords: `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` }));

  function edit(a?: WithId<Area>) {
    setEditing(a?.id ?? "new");
    setF(a ? { name: a.name, coords: `${a.lat}, ${a.lng}`, radiusKm: String(a.radiusKm), order: String(a.order), isActive: a.isActive } : { ...empty, order: String(areas.length) });
  }
  async function save() {
    if (!center) throw new Error("Set the centre: click the map or paste lat, lng.");
    const data = { name: f.name.trim(), lat: center.lat, lng: center.lng, radiusKm: Number(f.radiusKm), order: Number(f.order), isActive: f.isActive };
    if (editing === "new") await addDoc(collection(fb().db, Col.areas), data);
    else await updateDoc(doc(fb().db, Col.areas, editing!), data);
    setEditing(null);
  }

  return (
    <>
      <PageTitle description="Cities / regions users pick in the app. Deals within the radius are shown (straight-line distance)."
        actions={!editing && <Button onClick={() => edit()}>+ New area</Button>}>Areas</PageTitle>
      {editing && (
        <Card title={editing === "new" ? "New area" : "Edit area"}>
          <form className="grid lg:grid-cols-2 gap-6" onSubmit={(e) => { e.preventDefault(); run(save); }}>
            <div className="space-y-4">
              <Field label="Name"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Coachella Valley, CA" /></Field>
              <Field label="Centre (lat, lng)" hint="Click the map, paste coordinates, or find by name">
                <div className="flex gap-2">
                  <Input value={f.coords} onChange={(e) => setF({ ...f, coords: e.target.value })} />
                  <Button type="button" variant="secondary" onClick={() => run(async () => {
                    const r = await geocode(f.name);
                    if (!r) throw new Error("Place not found.");
                    setCoords(r);
                  })}>Find</Button>
                </div>
              </Field>
              <Field label={`Radius: ${f.radiusKm} km`}><input type="range" min="2" max="200" value={f.radiusKm} onChange={(e) => setF({ ...f, radiusKm: e.target.value })} className="w-full accent-brand-600" /></Field>
              <Field label="Order"><Input type="number" value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />Active</label>
              {center && <p className="text-sm text-zinc-600"><b>{inside(center, Number(f.radiusKm))}</b> store(s) inside this area.</p>}
              <ErrorText>{error}</ErrorText>
              <div className="flex gap-2"><Button disabled={busy}>Save</Button><Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div>
            </div>
            <AreaMap center={center} radiusKm={Number(f.radiusKm)} stores={placed} onPick={setCoords} />
          </form>
        </Card>
      )}
      <Card>
        <Table head={["Order", "Name", "Radius", "Stores", "Active", ""]} empty={!areas.length}>
          {areas.map((a) => (
            <tr key={a.id}>
              <td>{a.order}</td><td className="font-medium text-zinc-900">{a.name}</td><td>{a.radiusKm} km</td><td>{inside(a, a.radiusKm)}</td>
              <td><Badge tone={a.isActive ? "green" : "neutral"}>{a.isActive ? "active" : "off"}</Badge></td>
              <td className="text-right whitespace-nowrap">
                <Button variant="secondary" onClick={() => edit(a)}>Edit</Button>{" "}
                <Button variant="danger" onClick={() => confirm(`Delete ${a.name}?`) && run(() => deleteDoc(doc(fb().db, Col.areas, a.id)))}>Delete</Button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
