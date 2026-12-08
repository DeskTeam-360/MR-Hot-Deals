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
