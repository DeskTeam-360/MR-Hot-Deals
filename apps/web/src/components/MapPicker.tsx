"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useState } from "react";
import { parseLatLng, searchPlaces, type PlaceResult } from "@/lib/geo";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

export type LatLng = { lat: number; lng: number };

// Inline SVG pin: avoids Leaflet's default marker images breaking under bundlers.
const pin = L.divIcon({
  className: "",
  html: `<svg width="32" height="42" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill="#D7092B"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>`,
  iconSize: [32, 42],
  iconAnchor: [16, 42],
});

const DEFAULT_CENTER: LatLng = { lat: 33.72, lng: -116.29 }; // Coachella Valley

function ClickToPick({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/** Keeps the map centred on the value when it changes from outside (typing, paste, geocode). */
function Follow({ value }: { value: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15));
  }, [value?.lat, value?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Search box: places via Nominatim, or a pasted "lat, lng" / Google Maps link. */
function SearchBox({ onPick, near }: { onPick: (p: LatLng) => void; near: () => LatLng }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    const text = q.trim();
    if (!text) return;
    const pair = parseLatLng(text);
    if (pair) { onPick(pair); setResults(null); return; }
    setBusy(true); setError(null);
    try { setResults(await searchPlaces(text, near())); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="relative mb-2">
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          // The picker sits inside the location <form>: Enter must search, not submit.
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } if (e.key === "Escape") setResults(null); }}
          placeholder="Search a place or address, or paste lat, lng"
          className="w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm"
        />
        <button type="button" onClick={search} disabled={busy}
          className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm hover:bg-neutral-100 disabled:opacity-50">
          {busy ? "…" : "Search"}
        </button>
      </div>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      {results && (
        <ul className="absolute z-[1000] mt-1 w-full max-h-64 overflow-auto rounded-md border bg-white shadow-lg text-sm">
          {results.length === 0 && <li className="px-3 py-2 text-neutral-500">No places found.</li>}
          {results.map((r) => (
            <li key={`${r.lat},${r.lng}`}>
              <button type="button" className="w-full text-left px-3 py-2 hover:bg-neutral-100"
                onClick={() => { onPick({ lat: r.lat, lng: r.lng }); setResults(null); setQ(r.name.split(",")[0]); }}>
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Exposes the live map centre to the search box (for nearby-biased results). */
function TrackCenter({ onMove }: { onMove: (p: LatLng) => void }) {
  const map = useMapEvents({ moveend: () => { const c = map.getCenter(); onMove({ lat: c.lat, lng: c.lng }); } });
  return null;
}

/** Click on the map, drag the pin, or search to choose a coordinate. Must be loaded with ssr:false. */
export default function MapPicker({ value, onChange, height = 320 }: {
  value: LatLng | null; onChange: (p: LatLng) => void; height?: number;
}) {
  const center = value ?? DEFAULT_CENTER;
  const [viewCenter, setViewCenter] = useState<LatLng>(center);
  return (
    <div>
    <SearchBox onPick={onChange} near={() => viewCenter} />
    <div style={{ height }} className="rounded-md overflow-hidden border border-neutral-300 relative z-0">
      <MapContainer center={[center.lat, center.lng]} zoom={value ? 15 : 10} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <ClickToPick onPick={onChange} />
        <TrackCenter onMove={setViewCenter} />
        <Follow value={value} />
        {value && (
          <Marker
            position={[value.lat, value.lng]}
            icon={pin}
            draggable
            eventHandlers={{ dragend: (e) => { const p = (e.target as L.Marker).getLatLng(); onChange({ lat: p.lat, lng: p.lng }); } }}
          />
        )}
      </MapContainer>
    </div>
    </div>
  );
}
