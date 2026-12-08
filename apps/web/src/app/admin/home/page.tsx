"use client";

import { doc, orderBy, serverTimestamp, setDoc, where } from "firebase/firestore";
import { useState } from "react";
import { ImageUpload } from "@/components/ImageUpload";
import { Button, Card, ErrorText, Field, Input, Notice, PageTitle, Select, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { useCollection, useDoc } from "@/lib/hooks";

type SectionType = "banner" | "categories" | "campaign" | "featured" | "nearby";
type Section = { id: string; type: SectionType; title: string; enabled: boolean; campaignId?: string; couponIds?: string[]; imageUrl?: string; link?: string };

const TYPES: Record<SectionType, string> = { banner: "Banner image", categories: "Category shortcuts", campaign: "Campaign", featured: "Featured deals", nearby: "Nearby deals" };
const DEFAULTS: Section[] = [
  { id: "campaign-1", type: "campaign", title: "New User Special Treats", enabled: true },
  { id: "nearby-1", type: "nearby", title: "Nearby Deals For You", enabled: true },
];

export default function HomeLayoutPage() {
  const { data, loading, error } = useDoc<{ sections: Section[] }>(`${Col.appConfig}/home`);
  if (loading) return <p className="text-zinc-500">Loading…</p>;
  // Never fall back to defaults on a failed read: publishing would overwrite the real layout.
  if (error) return <ErrorText>Could not load the layout: {error}</ErrorText>;
  return <Editor initial={data?.sections ?? DEFAULTS} />;
}

function Editor({ initial }: { initial: Section[] }) {
  const [sections, setSections] = useState<Section[]>(initial);
  const [saved, setSaved] = useState(false);
  const [addType, setAddType] = useState<SectionType>("featured");
  const { data: campaigns } = useCollection<{ title: string }>(Col.campaigns, [orderBy("order")]);
  const { data: coupons } = useCollection<{ title: string }>(Col.coupons, [where("status", "==", "published")]);
  const { busy, error, run } = useAction();

  const change = (next: Section[]) => { setSections(next); setSaved(false); };
  const patch = (i: number, v: Partial<Section>) => change(sections.map((s, j) => (j === i ? { ...s, ...v } : s)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...sections];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    change(next);
  };
  const save = () => run(async () => {
    // Firestore rejects undefined values.
    await setDoc(doc(fb().db, Col.appConfig, "home"), { sections: JSON.parse(JSON.stringify(sections)), updatedAt: serverTimestamp() });
    setSaved(true);
  });

  return (
    <>
      <PageTitle description="Order and content of the mobile Home screen. The app will read this once it is connected to Firebase."
        actions={<Button disabled={busy} onClick={save}>{busy ? "Saving…" : "Publish layout"}</Button>}>App Home</PageTitle>
      {saved && <div className="mb-4"><Notice tone="green">Layout saved.</Notice></div>}
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-col xl:flex-row gap-8">
        <div className="flex-1">
          {sections.map((s, i) => (
            <Card key={s.id} title={`${i + 1}. ${TYPES[s.type]}`} actions={<>
              <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={s.enabled} onChange={(e) => patch(i, { enabled: e.target.checked })} />Show</label>
              <Button variant="secondary" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</Button>
              <Button variant="secondary" disabled={i === sections.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</Button>
              <Button variant="danger" onClick={() => change(sections.filter((_, j) => j !== i))}>Remove</Button>
            </>}>
              <div className="grid md:grid-cols-2 gap-4">
                <Field label="Section title"><Input value={s.title} onChange={(e) => patch(i, { title: e.target.value })} /></Field>
                {s.type === "campaign" && (
                  <Field label="Campaign">
                    <Select value={s.campaignId ?? ""} onChange={(e) => patch(i, { campaignId: e.target.value })}>
                      <option value="">— select —</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </Select>
                  </Field>
                )}
                {s.type === "banner" && (
                  <>
                    <Field label="Link (URL or deal id)"><Input value={s.link ?? ""} onChange={(e) => patch(i, { link: e.target.value })} /></Field>
                    <Field label="Image"><ImageUpload folder="home" value={s.imageUrl ? [s.imageUrl] : []} onChange={(v) => patch(i, { imageUrl: v[0] ?? "" })} /></Field>
                  </>
                )}
                {s.type === "featured" && (
                  <Field label="Deals">
                    <div className="max-h-40 overflow-auto space-y-1">
                      {coupons.map((c) => (
                        <label key={c.id} className="flex items-center gap-1.5 text-sm">
                          <input type="checkbox" checked={s.couponIds?.includes(c.id) ?? false}
                            onChange={(e) => patch(i, { couponIds: e.target.checked ? [...(s.couponIds ?? []), c.id] : (s.couponIds ?? []).filter((x) => x !== c.id) })} />
                          {c.title}
                        </label>
                      ))}
                      {!coupons.length && <span className="text-sm text-zinc-500">No published deals yet.</span>}
                    </div>
                  </Field>
                )}
              </div>
            </Card>
          ))}
          <div className="flex gap-2">
            <Select style={{ width: "auto" }} value={addType} onChange={(e) => setAddType(e.target.value as SectionType)}>
              {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Button variant="secondary" onClick={() => change([...sections, { id: `${addType}-${Date.now()}`, type: addType, title: TYPES[addType], enabled: true }])}>+ Add section</Button>
          </div>
        </div>
        <div className="shrink-0 self-center xl:self-start xl:sticky xl:top-6 w-[260px] overflow-hidden rounded-[2rem] border-[6px] border-zinc-900 bg-white">
          <div className="bg-brand-600 p-4 text-white">
            <div className="text-xl font-black italic">Mr. Hot Deals</div>
            <div className="mt-2 rounded-full bg-white px-3 py-1.5 text-xs text-zinc-400">Search Places</div>
          </div>
          <div className="h-[420px] space-y-3 overflow-y-auto p-3">
            {sections.filter((s) => s.enabled).map((s) => (
              <div key={s.id}>
                {s.type !== "banner" && <div className="mb-1 text-xs font-semibold">{s.title}</div>}
                {s.type === "banner" ? (
                  s.imageUrl
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={s.imageUrl} alt={s.title} className="h-20 w-full rounded-lg object-cover" />
                    : <div className="grid h-20 place-items-center rounded-lg bg-brand-50 text-xs text-brand-400">Banner</div>
                ) : (
                  <div className={s.type === "nearby" ? "grid grid-cols-2 gap-2" : "flex gap-2"}>
                    {Array.from({ length: s.type === "categories" || s.type === "nearby" ? 4 : 2 }, (_, k) => (
                      <div key={k} className={`rounded-lg bg-zinc-100 ${s.type === "categories" ? "h-10 w-10" : s.type === "nearby" ? "h-20" : "h-14 flex-1"}`} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
