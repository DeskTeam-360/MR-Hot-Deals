"use client";

import { addDoc, collection, deleteDoc, doc, GeoPoint, updateDoc } from "firebase/firestore";
import { useState } from "react";
import { Button, Card, ErrorText, Field, Input, Table, useAction } from "./ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { geocode, geohash } from "@/lib/geo";
import { useCollection, type WithId } from "@/lib/hooks";

export type LocationDoc = {
  label?: string | null; address: string; city: string; state: string; zip: string;
  lat: number; lng: number; geo?: { geohash: string; geopoint: GeoPoint };
};

const empty = { label: "", address: "", city: "", state: "", zip: "", lat: "", lng: "" };

/** CRUD for stores/{storeId}/locations, with OSM geocoding + geohash. */
export function LocationsManager({ storeId, readOnly }: { storeId: string; readOnly?: boolean }) {
  const path = `${Col.stores}/${storeId}/${Col.locations}`;
  const { data } = useCollection<LocationDoc>(path);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [f, setF] = useState(empty);
  const { busy, error, run, setError } = useAction();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  function edit(l?: WithId<LocationDoc>) {
    setEditing(l?.id ?? "new");
    setF(l ? { label: l.label ?? "", address: l.address, city: l.city, state: l.state, zip: l.zip, lat: String(l.lat), lng: String(l.lng) } : empty);
  }

  async function lookup() {
    const r = await geocode(`${f.address}, ${f.city}, ${f.state} ${f.zip}`);
    if (!r) return setError("Address not found, enter lat/lng manually.");
    setF({ ...f, lat: r.lat.toFixed(6), lng: r.lng.toFixed(6) });
  }

  async function save() {
    const lat = Number(f.lat), lng = Number(f.lng);
    if (!f.lat || !f.lng || Number.isNaN(lat) || Number.isNaN(lng)) throw new Error("Latitude/longitude required (use Find coordinates).");
    const data = {
      storeId, label: f.label || null, address: f.address, city: f.city, state: f.state, zip: f.zip, lat, lng,
      geo: { geohash: geohash(lat, lng), geopoint: new GeoPoint(lat, lng) },
    };
    if (editing === "new") await addDoc(collection(fb().db, path), data);
    else await updateDoc(doc(fb().db, path, editing!), data);
    setEditing(null);
  }

  return (
    <Card title={`Locations (${data.length})`} actions={!readOnly && <Button variant="ghost" onClick={() => edit()}>+ Add location</Button>}>
      <Table head={["Label", "Address", "Lat, Lng", ""]} empty={!data.length}>
        {data.map((l) => (
          <tr key={l.id}>
            <td>{l.label ?? "—"}</td>
            <td>{l.address}, {l.city}, {l.state} {l.zip}</td>
            <td>
              <a className="underline" target="_blank" rel="noreferrer"
                href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lng}#map=17/${l.lat}/${l.lng}`}>
                {l.lat.toFixed(5)}, {l.lng.toFixed(5)}
              </a>
            </td>
            <td className="text-right whitespace-nowrap">
              {!readOnly && <>
                <Button variant="ghost" onClick={() => edit(l)}>Edit</Button>{" "}
                <Button variant="danger" onClick={() => confirm("Delete this location?") && run(() => deleteDoc(doc(fb().db, path, l.id)))}>Delete</Button>
              </>}
            </td>
          </tr>
        ))}
      </Table>

      {editing && (
        <form className="grid md:grid-cols-3 gap-3 mt-4 border-t pt-4" onSubmit={(e) => { e.preventDefault(); run(save); }}>
          <Field label="Label (optional)"><Input value={f.label} onChange={set("label")} placeholder="Bermuda Dunes" /></Field>
          <Field label="Street address"><Input required value={f.address} onChange={set("address")} /></Field>
          <Field label="City"><Input required value={f.city} onChange={set("city")} /></Field>
          <Field label="State"><Input required value={f.state} onChange={set("state")} /></Field>
          <Field label="ZIP"><Input required value={f.zip} onChange={set("zip")} /></Field>
          <div className="flex items-end"><Button type="button" variant="ghost" onClick={() => run(lookup)}>Find coordinates</Button></div>
          <Field label="Latitude"><Input value={f.lat} onChange={set("lat")} /></Field>
          <Field label="Longitude"><Input value={f.lng} onChange={set("lng")} /></Field>
          <div className="flex items-end gap-2">
            <Button disabled={busy}>Save</Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
          <div className="md:col-span-3"><ErrorText>{error}</ErrorText></div>
        </form>
      )}
    </Card>
  );
}
