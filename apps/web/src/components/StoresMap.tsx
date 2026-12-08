"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { visibility } from "@/lib/stores";
import Link from "next/link";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

export type StorePoint = {
  key: string;
  storeId: string;
  storeName: string;
  status?: string;
  logoUrl?: string | null;
  tags?: string[];
  phone?: string | null;
  label?: string | null;
  address: string;
  lat: number;
  lng: number;
  liveDeals?: number;
  href?: string;
  /** Optional action rendered at the bottom of the popup (e.g. Edit). */
  onAction?: { label: string; run: () => void };
};

const COLORS: Record<string, string> = { approved: "#DC1F3E", pending: "#6B7280", suspended: "#6B7280" };
const icons = new Map<string, L.DivIcon>();
function iconFor(status = "approved") {
  if (!icons.has(status)) {
    const fill = COLORS[status] ?? COLORS.approved;
    icons.set(status, L.divIcon({
      className: "",
      html: `<svg width="28" height="37" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z" fill="${fill}"/><circle cx="12" cy="12" r="4.5" fill="#fff"/></svg>`,
      iconSize: [28, 37],
      iconAnchor: [14, 37],
      popupAnchor: [0, -32],
    }));
  }
  return icons.get(status)!;
}

/** Zooms to fit every pin whenever the set of pins changes. */
function FitBounds({ points }: { points: StorePoint[] }) {
  const map = useMap();
  const sig = points.map((p) => p.key).join("|");
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 14);
    else map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 14 });
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** All store locations on one OSM map; click a pin for store info. Load with ssr:false. */
export default function StoresMap({ points, height = 420 }: { points: StorePoint[]; height?: number }) {
  return (
    <div style={{ height }} className="rounded-md overflow-hidden border border-zinc-200 relative z-0">
      <MapContainer center={[33.72, -116.29]} zoom={10} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <FitBounds points={points} />
        {points.map((p) => (
          <Marker key={p.key} position={[p.lat, p.lng]} icon={iconFor(p.status)}>
            <Popup minWidth={220}>
              <div className="flex gap-2 items-start">
                {p.logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.logoUrl} alt="" className="w-10 h-10 rounded object-cover border" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-sm">{p.storeName}</div>
                  {!!p.tags?.length && <div className="text-xs text-zinc-500">{p.tags.join(" • ")}</div>}
                </div>
              </div>
              <div className="mt-2 text-xs space-y-0.5">
                {p.label && <div className="font-medium">{p.label}</div>}
                <div>{p.address}</div>
                {p.phone && <div>{p.phone}</div>}
                <div>
                  Status: <b style={{ color: COLORS[p.status ?? "approved"] }}>{visibility(p.status)}</b>
                  {p.liveDeals != null && <> · Live deals: <b>{p.liveDeals}</b></>}
                </div>
                <div className="text-zinc-500">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</div>
              </div>
              {p.href && <Link href={p.href} className="inline-block mt-2 text-xs font-semibold text-brand-600 hover:text-brand-800">Manage store →</Link>}
              {p.onAction && (
                <button type="button" onClick={p.onAction.run} className="mt-2 text-xs font-semibold text-brand-600 hover:text-brand-800">{p.onAction.label}</button>
              )}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
