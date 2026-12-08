"use client";

import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { useState } from "react";
import { fb } from "@/lib/firebase";

/** Uploads images under `public/<folder>/` and returns download URLs. */
export function ImageUpload({ folder, value, onChange, multiple = false }: {
  folder: string; value: string[]; onChange: (urls: string[]) => void; multiple?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(null);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        const r = ref(fb().storage, `public/${folder}/${Date.now()}-${f.name.replace(/[^\w.-]/g, "_")}`);
        await uploadBytes(r, f, { contentType: f.type });
        urls.push(await getDownloadURL(r));
      }
      onChange(multiple ? [...value, ...urls] : urls.slice(0, 1));
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-2">
        {value.map((u) => (
          <div key={u} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-20 w-20 object-cover rounded-lg ring-1 ring-zinc-200" />
            <button type="button" onClick={() => onChange(value.filter((x) => x !== u))}
              className="absolute -top-2 -right-2 grid h-5 w-5 place-items-center rounded-full bg-white text-xs text-zinc-600 shadow ring-1 ring-zinc-200 hover:text-red-600">×</button>
          </div>
        ))}
      </div>
      <input type="file" accept="image/*" multiple={multiple} disabled={busy} onChange={(e) => upload(e.target.files)} className="block text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100" />
      {busy && <span className="text-xs text-zinc-500 ml-2">Uploading…</span>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
