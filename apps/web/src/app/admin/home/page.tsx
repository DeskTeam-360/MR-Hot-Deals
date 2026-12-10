"use client";

import { doc, orderBy, serverTimestamp, setDoc, where } from "firebase/firestore";
import { useState } from "react";
import { DealPicker } from "@/components/DealPicker";
import { HomePreview } from "@/components/HomePreview";
import { ImageUpload } from "@/components/ImageUpload";
import { Button, Card, ErrorText, Field, Input, Notice, PageTitle, Select, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { notDeleted } from "@/lib/stores";
import { useCollection, useDoc } from "@/lib/hooks";

type SectionType = "banner" | "categories" | "campaign" | "featured" | "nearby";
type Slide = { imageUrl: string; kind?: "" | "deal" | "store"; targetId?: string };
type Section = { id: string; type: SectionType; slides?: Slide[]; layout?: "grid" | "column" | "chips"; title: string; subtitle?: string; enabled: boolean; campaignId?: string; couponIds?: string[]; imageUrl?: string; link?: string; startAt?: string; endAt?: string };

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

/** ISO string -> value for <input type="datetime-local"> (local time). */
const toLocal = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : undefined);

/** Where a section is in its schedule right now. */
function scheduleState(s: Section): { label: string; tone: "green" | "amber" | "zinc" } {
  if (!s.enabled) return { label: "Hidden", tone: "zinc" };
  const now = Date.now();
  if (s.startAt && new Date(s.startAt).getTime() > now) return { label: `Scheduled · starts ${new Date(s.startAt).toLocaleString()}`, tone: "amber" };
  if (s.endAt && new Date(s.endAt).getTime() <= now) return { label: `Ended ${new Date(s.endAt).toLocaleString()}`, tone: "zinc" };
  return { label: s.endAt ? `Live · until ${new Date(s.endAt).toLocaleString()}` : "Live", tone: "green" };
}

/** Banner slides: each has its own image and can open a deal or a merchant in the app. */
function SlidesEditor({ slides, deals, stores, onChange }: {
  slides: Slide[]; deals: { id: string; title: string; storeId: string }[]; stores: { id: string; name: string }[]; onChange: (s: Slide[]) => void;
}) {
  const set = (k: number, v: Partial<Slide>) => onChange(slides.map((x, j) => (j === k ? { ...x, ...v } : x)));
  const move = (k: number, d: -1 | 1) => { const n = [...slides]; [n[k], n[k + d]] = [n[k + d], n[k]]; onChange(n); };
  const storeName = (id: string) => stores.find((s) => s.id === id)?.name ?? "";
  return (
    <div className="md:col-span-2 space-y-3">
      <p className="text-sm font-medium">Slides <span className="text-xs font-normal text-zinc-500">· customers swipe through them; each can open a deal or a merchant</span></p>
      {slides.map((sl, k) => (
        <div key={k} className="grid gap-3 rounded-lg border border-zinc-200 p-3 md:grid-cols-[auto_1fr]">
          <ImageUpload spec="banner" folder="home" value={sl.imageUrl ? [sl.imageUrl] : []} onChange={(v) => set(k, { imageUrl: v[0] ?? "" })} />
          <div className="space-y-2">
            <div className="grid gap-2 md:grid-cols-2">
              <Select value={sl.kind ?? ""} onChange={(e) => set(k, { kind: e.target.value as Slide["kind"], targetId: "" })}>
                <option value="">Not clickable</option><option value="deal">Opens a deal</option><option value="store">Opens a merchant</option>
              </Select>
              {sl.kind === "deal" && (
                <Select value={sl.targetId ?? ""} onChange={(e) => set(k, { targetId: e.target.value })}>
                  <option value="">— pick a deal —</option>
                  {deals.map((d) => <option key={d.id} value={d.id}>{d.title} · {storeName(d.storeId)}</option>)}
                </Select>
              )}
              {sl.kind === "store" && (
                <Select value={sl.targetId ?? ""} onChange={(e) => set(k, { targetId: e.target.value })}>
                  <option value="">— pick a merchant —</option>
                  {stores.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
                </Select>
              )}
            </div>
            {sl.kind && !sl.targetId && <p className="text-xs text-amber-700">Pick where this slide goes, or set it to Not clickable.</p>}
            <div className="flex gap-2">
              <Button type="button" variant="secondary" disabled={k === 0} onClick={() => move(k, -1)}>↑</Button>
              <Button type="button" variant="secondary" disabled={k === slides.length - 1} onClick={() => move(k, 1)}>↓</Button>
              <Button type="button" variant="secondary" onClick={() => onChange(slides.filter((_, j) => j !== k))}>Remove slide</Button>
            </div>
          </div>
        </div>
      ))}
      {slides.length < 8 && <Button type="button" variant="secondary" onClick={() => onChange([...slides, { imageUrl: "" }])}>Add slide</Button>}
    </div>
  );
}

function Editor({ initial }: { initial: Section[] }) {
  const [sections, setSections] = useState<Section[]>(initial);
  const [saved, setSaved] = useState(false);
  const [addType, setAddType] = useState<SectionType>("featured");
  const { data: campaigns } = useCollection<{ title: string; deletedAt?: unknown; bannerUrl?: string | null; couponIds?: string[] }>(Col.campaigns, [orderBy("order")]);
  const { data: coupons } = useCollection<{ title: string; storeId: string; images?: string[] }>(Col.coupons, [where("status", "==", "published")]);
  const { data: stores } = useCollection<{ name: string }>(Col.stores, [orderBy("name")]);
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
      <PageTitle description="Order, content and schedule of the mobile Home screen. Sections with a start or end time appear in the app only inside that window."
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
                <Field label="Subtitle (optional)"><Input value={s.subtitle ?? ""} placeholder="Small line under the title" onChange={(e) => patch(i, { subtitle: e.target.value })} /></Field>
                <Field label="Show from (optional)"><Input type="datetime-local" value={toLocal(s.startAt)} onChange={(e) => patch(i, { startAt: fromLocal(e.target.value) })} /></Field>
                <Field label="Show until (optional)"><Input type="datetime-local" value={toLocal(s.endAt)} onChange={(e) => patch(i, { endAt: fromLocal(e.target.value) })} /></Field>
                {(() => { const st = scheduleState(s); return <p className={`md:col-span-2 text-xs ${st.tone === "green" ? "text-green-700" : st.tone === "amber" ? "text-amber-700" : "text-zinc-500"}`}>{st.label}</p>; })()}
                {s.type === "campaign" && (
                  <Field label="Campaign">
                    <Select value={s.campaignId ?? ""} onChange={(e) => patch(i, { campaignId: e.target.value })}>
                      <option value="">— select —</option>{campaigns.filter((c) => !c.deletedAt).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </Select>
                  </Field>
                )}
                {s.type === "categories" && (
                  <Field label="Show as" hint="How the categories look in the app">
                    <Select value={s.layout ?? "grid"} onChange={(e) => patch(i, { layout: e.target.value as Section["layout"] })}>
                      <option value="grid">Grid (two per row)</option><option value="column">Column (one wide card per row)</option><option value="chips">Chips (scrolling pills)</option>
                    </Select>
                  </Field>
                )}
                {s.type === "banner" && (
                  <SlidesEditor
                    slides={s.slides ?? (s.imageUrl ? [{ imageUrl: s.imageUrl }] : [])}
                    deals={coupons} stores={notDeleted(stores)}
                    onChange={(slides) => patch(i, { slides, imageUrl: slides[0]?.imageUrl ?? "" })}
                  />
                )}
                {s.type === "featured" && (
                  <DealPicker label="Deals" deals={coupons} value={s.couponIds ?? []} onChange={(couponIds) => patch(i, { couponIds })} />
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
        <div className="shrink-0 self-center xl:self-start xl:sticky xl:top-6">
          <HomePreview sections={sections} coupons={coupons} campaigns={campaigns} />
          <p className="mt-2 text-center text-xs text-zinc-400">&quot;Nearby&quot; shows any 4 live deals here.</p>
        </div>
      </div>
    </>
  );
}
