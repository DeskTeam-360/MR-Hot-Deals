"use client";

import { addDoc, collection, doc, GeoPoint, updateDoc } from "firebase/firestore";
import { moveToTrash } from "@/lib/trash";
import dynamic from "next/dynamic";
import { useState } from "react";
import { HoursEditor } from "./HoursEditor";
import { Badge, Button, Card, ErrorText, Field, Input, Table, useAction } from "./ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { geocode, geohash, parseLatLng } from "@/lib/geo";
import { useCollection, type WithId } from "@/lib/hooks";
import { isOpenNow, type OpeningHours } from "@/lib/hours";

// Leaflet touches `window`, so the map only renders in the browser.
const StoresMap = dynamic(() => import("./StoresMap"), {
  ssr: false,
  loading: () => <div className="h-72 rounded-md border bg-zinc-100 grid place-items-center text-sm text-zinc-500">Loading map…</div>,
});
const MapPicker = dynamic(() => import("./MapPicker"), {
  ssr: false,
  loading: () => <div className="h-80 rounded-md border bg-zinc-100 grid place-items-center text-sm text-zinc-500">Loading map…</div>,
});

export type LocationDoc = {
  label?: string | null; address: string; city: string; state: string; zip: string;
  lat: number; lng: number; geo?: { geohash: string; geopoint: GeoPoint }; needsCoordinates?: boolean;
  openingHours?: OpeningHours;
};

const empty = { label: "", address: "", city: "", state: "", zip: "", lat: "", lng: "" };
const hasCoords = (l: LocationDoc) => !l.needsCoordinates && !(l.lat === 0 && l.lng === 0);

/** CRUD for stores/{storeId}/locations: map picker, smart paste, OSM geocoding, geohash. */
export type StoreInfo = { name: string; status?: string; logoUrl?: string | null; tags?: string[]; phone?: string | null };

export function LocationsManager({ storeId, readOnly, store }: { storeId: string; readOnly?: boolean; store?: StoreInfo | null }) {
  const path = `${Col.stores}/${storeId}/${Col.locations}`;
  const { data, loading } = useCollection<LocationDoc>(path);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [f, setF] = useState(empty);
  const [hours, setHours] = useState<OpeningHours>({});
  const { busy, error, run, setError } = useAction();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const lat = Number(f.lat), lng = Number(f.lng);
  const point = f.lat !== "" && f.lng !== "" && !Number.isNaN(lat) && !Number.isNaN(lng) ? { lat, lng } : null;
  const setPoint = (p: { lat: number; lng: number }) => setF((prev) => ({ ...prev, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) }));

  /**
   * Pasting "11.4,11.2" (or a Google Maps link) into either field fills both
   * immediately; a pair typed by hand is split when the field loses focus.
   */
  const coordProps = (k: "lat" | "lng") => ({
    value: f[k],
    onChange: (e: { target: { value: string } }) => setF((prev) => ({ ...prev, [k]: e.target.value })),
    onPaste: (e: React.ClipboardEvent<HTMLInputElement>) => {
      const pair = parseLatLng(e.clipboardData.getData("text"));
      if (pair) { e.preventDefault(); setPoint(pair); }
    },
    onBlur: (e: { target: { value: string } }) => {
      const pair = parseLatLng(e.target.value);
      if (pair) setPoint(pair);
      else setF((prev) => ({ ...prev, [k]: e.target.value.trim() }));
    },
  });

  function edit(l?: WithId<LocationDoc>) {
    setError(null);
    setEditing(l?.id ?? "new");
    setHours(l?.openingHours ?? {});
    setF(l ? {
      label: l.label ?? "", address: l.address, city: l.city, state: l.state, zip: l.zip,
      lat: hasCoords(l) ? String(l.lat) : "", lng: hasCoords(l) ? String(l.lng) : "",
    } : empty);
  }

  async function lookup() {
    const r = await geocode([f.address, f.city, f.state, f.zip].filter(Boolean).join(", "));
    if (!r) throw new Error("Address not found. Click on the map or paste coordinates instead.");
    setPoint(r);
  }

  async function save() {
    if (!point) throw new Error("Pick the location on the map, or enter latitude & longitude.");
    if (Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) throw new Error("Latitude must be -90..90 and longitude -180..180.");
    const data = {
      storeId, label: f.label || null, address: f.address, city: f.city, state: f.state, zip: f.zip,
      lat: point.lat, lng: point.lng, needsCoordinates: false, openingHours: hours,
      geo: { geohash: geohash(point.lat, point.lng), geopoint: new GeoPoint(point.lat, point.lng) },
    };
    if (editing === "new") await addDoc(collection(fb().db, path), data);
    else await updateDoc(doc(fb().db, path, editing!), data);
    setEditing(null);
  }

  const points = data.filter(hasCoords).map((l) => ({
    key: l.id, storeId, storeName: store?.name ?? "Location", status: store?.status,
    logoUrl: store?.logoUrl, tags: store?.tags, phone: store?.phone, label: l.label,
    address: [l.address, l.city, l.state, l.zip].filter(Boolean).join(", "), lat: l.lat, lng: l.lng,
    onAction: readOnly ? undefined : { label: "Edit this location", run: () => edit(l) },
  }));

  return (
    <Card title={`Locations (${data.length})`} actions={!readOnly && !editing && <Button onClick={() => edit()}>+ Add location</Button>}>
      {!editing && points.length > 0 && <div className="mb-4"><StoresMap points={points} height={300} /></div>}
      <Table head={["Label", "Address", "Coordinates", "Now", ""]} empty={!loading && !data.length}>
        {data.map((l) => (
          <tr key={l.id}>
            <td>{l.label ?? "—"}</td>
            <td>{[l.address, l.city, l.state, l.zip].filter(Boolean).join(", ")}</td>
            <td>
              {hasCoords(l) ? (
                <a className="font-medium text-brand-600 hover:text-brand-800" target="_blank" rel="noreferrer"
                  href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lng}#map=17/${l.lat}/${l.lng}`}>
                  {l.lat.toFixed(5)}, {l.lng.toFixed(5)}
                </a>
              ) : <span className="text-amber-700">Not set. Edit to pick on map</span>}
            </td>
            <td>
              {isOpenNow(l.openingHours) === null ? <span className="text-amber-700">No hours</span>
                : isOpenNow(l.openingHours) ? <Badge tone="green">Open</Badge> : <Badge>Closed</Badge>}
            </td>
            <td className="text-right whitespace-nowrap">
              {!readOnly && <>
                <Button variant="ghost" onClick={() => edit(l)}>Edit</Button>{" "}
                <Button variant="danger" onClick={() => confirm("Move this location to trash? Mr. Hot Deals can restore it.") && run(() => moveToTrash("location", [l.label, l.address].filter(Boolean).join(" \u00b7 ") || l.id, `${path}/${l.id}`, l, path.split("/")[1]))}>Trash</Button>
              </>}
            </td>
          </tr>
        ))}
      </Table>

      {editing && (
        <form className="mt-4 border-t pt-4 grid lg:grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); run(save); }}>
          <div className="space-y-3">
            <h3 className="font-semibold">{editing === "new" ? "New location" : "Edit location"}</h3>
            <Field label="Label (optional)"><Input value={f.label} onChange={set("label")} placeholder="e.g. Bermuda Dunes" /></Field>
            <Field label="Street address"><Input required value={f.address} onChange={set("address")} placeholder="40100 Washington St. #131" /></Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="City"><Input required value={f.city} onChange={set("city")} /></Field>
              <Field label="State"><Input required value={f.state} onChange={set("state")} /></Field>
              <Field label="ZIP"><Input value={f.zip} onChange={set("zip")} /></Field>
            </div>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => run(lookup)}>Find coordinates from address</Button>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Latitude"><Input inputMode="decimal" {...coordProps("lat")} placeholder="33.741700" /></Field>
              <Field label="Longitude"><Input inputMode="decimal" {...coordProps("lng")} placeholder="-116.291100" /></Field>
            </div>
            <p className="text-xs text-zinc-500">
              Tip: paste <code>33.7417, -116.2911</code> or a Google Maps link into either field and it fills both.
            </p>
            <HoursEditor value={hours} onChange={setHours} />
            <ErrorText>{error}</ErrorText>
            <div className="flex gap-2">
              <Button disabled={busy}>{busy ? "Saving…" : "Save location"}</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            </div>
          </div>
          <div>
            <div className="text-sm font-medium mb-1">Search, click the map, or drag the pin</div>
            <MapPicker value={point} onChange={setPoint} />
          </div>
        </form>
      )}
    </Card>
  );
}
