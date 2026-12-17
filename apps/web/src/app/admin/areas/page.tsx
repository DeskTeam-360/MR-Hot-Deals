"use client";

import { addDoc, collection, doc, orderBy, updateDoc } from "firebase/firestore";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { PlaceSearch } from "@/components/PlaceSearch";
import type { LocationDoc } from "@/components/LocationsManager";
import { Badge, Button, Card, ErrorText, Field, Input, PageTitle, Table, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { haversineKm, parseLatLng } from "@/lib/geo";
import { notDeleted } from "@/lib/stores";
import { moveToTrash } from "@/lib/trash";
import { useCollection, useCollectionGroup, type WithId } from "@/lib/hooks";

const AreaMap = dynamic(() => import("@/components/AreaMap"), { ssr: false, loading: () => <div className="h-[360px] rounded-lg bg-zinc-100" /> });

type Area = { name: string; lat: number; lng: number; radiusKm: number; order: number; isActive: boolean };
const empty = { name: "", lat: "", lng: "", radiusKm: "40", order: "0", isActive: true };

export default function AreasPage() {
  const { data: areas } = useCollection<Area>(Col.areas, [orderBy("order")]);
  const { data: locations } = useCollectionGroup<LocationDoc>(Col.locations);
  const { data: stores } = useCollection<{ name: string }>(Col.stores);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [f, setF] = useState(empty);
  const [viewing, setViewing] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  const center = parseLatLng(`${f.lat}, ${f.lng}`);
  const live = new Set(notDeleted(stores).map((s) => s.id));
  const placed = locations.filter((l) => live.has(l.parentId) && !(l.lat === 0 && l.lng === 0))
    .map((l) => ({ key: `${l.parentId}/${l.id}`, storeId: l.parentId, lat: l.lat, lng: l.lng, name: stores.find((s) => s.id === l.parentId)?.name ?? "Store" }));
  /** Stores with at least one location inside the circle, nearest first. */
  const inside = (a: { lat: number; lng: number }, km: number) => {
    const nearest = new Map<string, { name: string; km: number }>();
    for (const p of placed) {
      const d = haversineKm(a, p);
      if (d <= km && d < (nearest.get(p.storeId)?.km ?? Infinity)) nearest.set(p.storeId, { name: p.name, km: d });
    }
    return [...nearest].map(([id, v]) => ({ id, ...v })).sort((x, y) => x.km - y.km);
  };
  const storeList = (list: ReturnType<typeof inside>) => (
    <div className="rounded-lg ring-1 ring-zinc-200">
      <div className="border-b border-zinc-100 px-3 py-2 text-sm font-semibold">{list.length} store(s) inside this area</div>
      <ul className="max-h-80 overflow-auto text-sm">
        {list.map((x) => (
          <li key={x.id} className="flex justify-between gap-3 px-3 py-1.5">
            <Link className="truncate hover:text-brand-700" href={`/admin/stores/${x.id}`}>{x.name}</Link>
            <span className="shrink-0 text-zinc-500">{x.km.toFixed(1)} km</span>
          </li>
        ))}
        {!list.length && <li className="px-3 py-2 text-zinc-500">No store locations within the radius.</li>}
      </ul>
    </div>
  );
  const setCoords = (p: { lat: number; lng: number }) => setF((prev) => ({ ...prev, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) }));
  /** Typing into one box; a pasted "lat, lng" pair fills both. */
  const typeCoord = (key: "lat" | "lng", value: string) => {
    const pair = parseLatLng(value);
    if (pair) setCoords(pair);
    else setF((prev) => ({ ...prev, [key]: value }));
  };
  const viewed = areas.find((a) => a.id === viewing);

  function edit(a?: WithId<Area>) {
    setEditing(a?.id ?? "new");
    setF(a ? { name: a.name, lat: String(a.lat), lng: String(a.lng), radiusKm: String(a.radiusKm), order: String(a.order), isActive: a.isActive } : { ...empty, order: String(areas.length) });
  }
  async function save() {
    if (!center) throw new Error("Set a valid latitude and longitude, or click the map.");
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
              <Field label="Search a place" group>
                {/* Picking a result sets the centre, and the name if it is still empty. */}
                <PlaceSearch near={() => center ?? undefined} onPick={(p, name) => {
                  setCoords(p);
                  if (name) setF((prev) => (prev.name.trim() ? prev : { ...prev, name }));
                }} />
              </Field>
              <Field label="Name"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Coachella Valley, CA" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Latitude"><Input required inputMode="decimal" placeholder="33.7206" value={f.lat} onChange={(e) => typeCoord("lat", e.target.value)} /></Field>
                <Field label="Longitude"><Input required inputMode="decimal" placeholder="-116.2156" value={f.lng} onChange={(e) => typeCoord("lng", e.target.value)} /></Field>
              </div>
              <p className="text-xs text-zinc-500">Search above, click the map, or paste &quot;lat, lng&quot;.</p>
              <Field label={`Radius: ${f.radiusKm} km`}><input type="range" min="2" max="200" value={f.radiusKm} onChange={(e) => setF({ ...f, radiusKm: e.target.value })} className="w-full accent-brand-600" /></Field>
              <Field label="Order"><Input type="number" value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />Active <span className="text-zinc-500">(off = shown as &quot;Coming soon&quot; in the app)</span></label>
              {center && storeList(inside(center, Number(f.radiusKm)))}
              <ErrorText>{error}</ErrorText>
              <div className="flex gap-2"><Button disabled={busy}>Save</Button><Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div>
            </div>
            <AreaMap center={center} radiusKm={Number(f.radiusKm)} stores={placed} onPick={setCoords} />
          </form>
        </Card>
      )}
      {!editing && viewed && (
        <Card title={viewed.name} description={`${viewed.lat}, ${viewed.lng} · radius ${viewed.radiusKm} km`}
          actions={<Button variant="secondary" onClick={() => setViewing(null)}>Close</Button>}>
          <div className="grid gap-6 lg:grid-cols-2">
            {storeList(inside(viewed, viewed.radiusKm))}
            <AreaMap center={viewed} radiusKm={viewed.radiusKm} stores={placed} />
          </div>
        </Card>
      )}
      <Card>
        <Table head={["Order", "Name", "Radius", "Stores", "Active", ""]} empty={!areas.length}>
          {areas.map((a) => (
            <tr key={a.id} aria-current={a.id === (editing ?? viewing)} className={a.id === (editing ?? viewing) ? "[&>td]:bg-brand-50 [&>td:first-child]:shadow-[inset_4px_0_0_var(--color-brand-600)]" : undefined}>
              <td>{a.order}</td><td className="font-medium text-zinc-900">{a.name}{a.id === (editing ?? viewing) && <span className="ml-2"><Badge tone="brand">{editing ? "editing" : "viewing"}</Badge></span>}</td><td>{a.radiusKm} km</td><td>{inside(a, a.radiusKm).length}</td>
              <td><Badge tone={a.isActive ? "green" : "neutral"}>{a.isActive ? "active" : "off"}</Badge></td>
              <td className="text-right whitespace-nowrap">
                <Button variant="secondary" onClick={() => { setEditing(null); setViewing(a.id); }}>View</Button>{" "}
                <Button variant="secondary" onClick={() => edit(a)}>Edit</Button>{" "}
                <Button variant="danger" onClick={() => confirm(`Move ${a.name} to trash? You can restore it from Trash.`) && run(() => moveToTrash("area", a.name, `${Col.areas}/${a.id}`, a))}>Trash</Button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
