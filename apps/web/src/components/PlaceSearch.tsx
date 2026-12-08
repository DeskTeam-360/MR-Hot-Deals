"use client";

import { useState } from "react";
import { parseLatLng, searchPlaces, type PlaceResult } from "@/lib/geo";

type LatLng = { lat: number; lng: number };

/** Search box: places via Nominatim, or a pasted "lat, lng" / Google Maps link. */
export function PlaceSearch({ onPick, near }: { onPick: (p: LatLng, name?: string) => void; near?: () => LatLng | undefined }) {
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
    try { setResults(await searchPlaces(text, near?.())); }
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
          className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm"
        />
        <button type="button" onClick={search} disabled={busy}
          className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm hover:bg-zinc-100 disabled:opacity-50">
          {busy ? "…" : "Search"}
        </button>
      </div>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      {results && (
        <ul className="absolute z-[1000] mt-1 w-full max-h-64 overflow-auto rounded-md border bg-white shadow-lg text-sm">
          {results.length === 0 && <li className="px-3 py-2 text-zinc-500">No places found.</li>}
          {results.map((r) => (
            <li key={`${r.lat},${r.lng}`}>
              <button type="button" className="w-full text-left px-3 py-2 hover:bg-zinc-100"
                onClick={() => { onPick({ lat: r.lat, lng: r.lng }, r.name.split(",").slice(0, 2).join(",").trim()); setResults(null); setQ(r.name.split(",")[0]); }}>
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
