"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";

import { haversineKm } from "@/lib/geo";

type P = { lat: number; lng: number };

function Events({ onPick, center, radiusKm }: { onPick?: (p: P) => void; center: P | null; radiusKm: number }) {
  const map = useMap();
  useMapEvents({ click: (e) => onPick?.({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  // Zoom so the whole circle stays visible.
  useEffect(() => { if (center) map.fitBounds(L.latLng(center.lat, center.lng).toBounds(radiusKm * 2000)); }, [center?.lat, center?.lng, radiusKm]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Area centre + radius circle, with store locations as dots. Green dots are inside the area. Click to set the centre. */
export default function AreaMap({ center, radiusKm, stores, onPick }: {
  center: P | null; radiusKm: number; stores: (P & { key: string; name: string })[]; onPick?: (p: P) => void;
}) {
  const c = center ?? { lat: 33.72, lng: -116.29 };
  return (
    <div className="relative z-0 h-[360px] overflow-hidden rounded-lg ring-1 ring-zinc-200">
      <MapContainer center={[c.lat, c.lng]} zoom={10} style={{ height: "100%", width: "100%" }}>
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
        <Events onPick={onPick} center={center} radiusKm={radiusKm} />
        {center && <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} pathOptions={{ color: "#DC1F3E", fillOpacity: 0.08 }} />}
        {stores.map((s) => (
          <CircleMarker key={s.key} center={[s.lat, s.lng]} radius={5}
            pathOptions={{ color: center && haversineKm(center, s) <= radiusKm ? "#159a82" : "#a1a1aa", fillOpacity: 0.9 }}>
            <Tooltip>{s.name}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
