const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

/** Standard geohash (same algorithm as geoflutterfire_plus). */
export function geohash(lat: number, lng: number, precision = 9): string {
  let latR = [-90, 90], lngR = [-180, 180];
  let hash = "", bit = 0, ch = 0, even = true;
  while (hash.length < precision) {
    const r = even ? lngR : latR;
    const v = even ? lng : lat;
    const mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch |= 1 << (4 - bit); r[0] = mid; } else { r[1] = mid; }
    if (even) lngR = r; else latR = r;
    even = !even;
    if (bit < 4) bit++; else { hash += BASE32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

/**
 * Address -> lat/lng with OpenStreetMap Nominatim (max 1 req/s, fine for admin use).
 * Swap for a paid geocoder if volume grows.
 */
export async function geocode(address: string): Promise<{ lat: number; lng: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const json = (await res.json()) as { lat: string; lon: string }[];
  return json[0] ? { lat: Number(json[0].lat), lng: Number(json[0].lon) } : null;
}

/**
 * Parses a pasted coordinate pair into lat/lng. Accepts
 *   "11.4,11.2" · "11.4, 11.2" · "11.4 11.2" · "(11.4, 11.2)"
 *   Google Maps URLs containing "@11.4,11.2" or "?q=11.4,11.2".
 * Returns null when the text is a single number (normal typing).
 */
export function parseLatLng(text: string): { lat: number; lng: number } | null {
  const fromUrl = text.match(/[@=](-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  const plain = text.trim().replace(/^\(|\)$/g, "").match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/);
  const m = fromUrl ?? plain;
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export type PlaceResult = { name: string; lat: number; lng: number };

/**
 * Free-text place search (OSM Nominatim), biased to the current map view.
 * Nominatim allows ~1 request/second, so call it on Enter/click, not per keystroke.
 */
export async function searchPlaces(
  q: string,
  near?: { lat: number; lng: number },
): Promise<PlaceResult[]> {
  const params = new URLSearchParams({ format: "json", limit: "6", q });
  if (near) {
    const d = 0.5; // ~50 km box: preferred, not a hard limit
    params.set("viewbox", `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`);
  }
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Search failed (${res.status}).`);
  const json = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  return json.map((r) => ({ name: r.display_name, lat: Number(r.lat), lng: Number(r.lon) }));
}

/** Great-circle distance in km (haversine). Mirrors shared_models `haversineKm`. */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
