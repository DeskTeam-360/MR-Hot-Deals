"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useState } from "react";
import { PlaceSearch } from "./PlaceSearch";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

export type LatLng = { lat: number; lng: number };

// Inline SVG pin: avoids Leaflet's default marker images breaking under bundlers.
const pin = L.divIcon({
  className: "",
  html: `<svg width="32" height="42" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill="#DC1F3E"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>`,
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
    <PlaceSearch onPick={onChange} near={() => viewCenter} />
    <div style={{ height }} className="rounded-md overflow-hidden border border-zinc-300 relative z-0">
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
