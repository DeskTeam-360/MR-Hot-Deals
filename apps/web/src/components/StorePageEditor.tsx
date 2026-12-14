"use client";

import { doc, updateDoc, where } from "firebase/firestore";
import { useState } from "react";
import { DealPicker } from "@/components/DealPicker";
import { ImageUpload } from "@/components/ImageUpload";
import { StorePagePreview, type PreviewStore } from "@/components/StorePagePreview";
import { Button, Card, ErrorText, Field, Input, Notice, PageTitle, Select, Textarea, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { useCollection, useDoc } from "@/lib/hooks";

type Type = "locations" | "deals" | "about" | "featured" | "gallery" | "banner";
type Section = {
  id: string; type: Type; title?: string; enabled?: boolean; startAt?: string; endAt?: string;
  text?: string; couponIds?: string[]; images?: string[]; imageUrl?: string; link?: string;
};

const LABEL: Record<Type, string> = {
  locations: "Locations", deals: "Available deals", about: "About us", featured: "Featured deals", gallery: "Photo gallery", banner: "Banner image",
};
/** Always on the page: the merchant can move them but not hide or remove them. */
const FIXED: Type[] = ["locations", "deals"];
const ADDABLE: Type[] = ["about", "featured", "gallery", "banner"];
const DEFAULT: Section[] = [{ id: "locations", type: "locations" }, { id: "deals", type: "deals" }];

const toLocal = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : undefined);

/** Loads a store's page layout and shows the editor (admin: any store; merchant: their own). */
export function StorePageEditor({ storeId }: { storeId: string }) {
  const { data: store, loading, error } = useDoc<PreviewStore & { pageSections?: Section[] }>(`${Col.stores}/${storeId}`);
  if (loading || !store) return <p className="text-zinc-500">Loading…</p>;
  if (error) return <ErrorText>Could not load the page: {error}</ErrorText>;
  return <Editor key={storeId} storeId={storeId} store={store} initial={store.pageSections?.length ? store.pageSections : DEFAULT} />;
}

function Editor({ storeId, store, initial }: { storeId: string; store: PreviewStore; initial: Section[] }) {
  const [sections, setSections] = useState<Section[]>(() => {
    // Make sure the two fixed sections are present, even on an older saved layout.
    const have = new Set(initial.map((s) => s.type));
    return [...initial, ...DEFAULT.filter((d) => !have.has(d.type))];
  });
  const [addType, setAddType] = useState<Type>("about");
  const [saved, setSaved] = useState(false);
  const { data: coupons } = useCollection<{ title: string; storeId: string; status?: string }>(Col.coupons, [where("storeId", "==", storeId)], [storeId]);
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
    await updateDoc(doc(fb().db, Col.stores, storeId), { pageSections: JSON.parse(JSON.stringify(sections)) });
    setSaved(true);
  });
  const state = (s: Section) => {
    if (s.enabled === false) return "Hidden";
    const now = Date.now();
    if (s.startAt && new Date(s.startAt).getTime() > now) return `Scheduled · starts ${new Date(s.startAt).toLocaleString()}`;
    if (s.endAt && new Date(s.endAt).getTime() <= now) return `Ended ${new Date(s.endAt).toLocaleString()}`;
    return s.endAt ? `Live · until ${new Date(s.endAt).toLocaleString()}` : "Live";
  };

  return (
    <>
      <PageTitle description="Arrange what customers see on your store page in the app. Changes go live as soon as you publish. Locations and deals always stay on the page."
        actions={<Button disabled={busy} onClick={save}>{busy ? "Saving…" : "Publish page"}</Button>}>Store page</PageTitle>
      {saved && <div className="mb-4"><Notice tone="green">Store page saved. It is live in the app.</Notice></div>}
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1">
      {sections.map((s, i) => {
        const fixed = FIXED.includes(s.type);
        return (
          <Card key={s.id} title={`${i + 1}. ${LABEL[s.type]}`} actions={<>
            {!fixed && <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={s.enabled !== false} onChange={(e) => patch(i, { enabled: e.target.checked })} />Show</label>}
            <Button variant="secondary" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</Button>
            <Button variant="secondary" disabled={i === sections.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</Button>
            {!fixed && <Button variant="danger" onClick={() => change(sections.filter((_, j) => j !== i))}>Remove</Button>}
          </>}>
            {fixed ? (
              <p className="text-sm text-zinc-500">{s.type === "locations" ? "Your addresses, opening hours and directions." : "The list of your live deals."} This section is always shown.</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Section title"><Input value={s.title ?? ""} placeholder={LABEL[s.type]} onChange={(e) => patch(i, { title: e.target.value })} /></Field>
                <div className="hidden md:block" />
                <Field label="Show from (optional)"><Input type="datetime-local" value={toLocal(s.startAt)} onChange={(e) => patch(i, { startAt: fromLocal(e.target.value) })} /></Field>
                <Field label="Show until (optional)"><Input type="datetime-local" value={toLocal(s.endAt)} onChange={(e) => patch(i, { endAt: fromLocal(e.target.value) })} /></Field>
                <p className="text-xs text-zinc-500 md:col-span-2">{state(s)}</p>
                {s.type === "about" && (
                  <div className="md:col-span-2"><Field label="Text"><Textarea rows={5} maxLength={1000} value={s.text ?? ""} onChange={(e) => patch(i, { text: e.target.value })} /></Field></div>
                )}
                {s.type === "featured" && (
                  <div className="md:col-span-2"><DealPicker label="Deals" deals={coupons.filter((c) => c.status === "published")} value={s.couponIds ?? []} onChange={(couponIds) => patch(i, { couponIds })} /></div>
                )}
                {s.type === "gallery" && (
                  <div className="md:col-span-2"><Field label="Photos" group><ImageUpload multiple spec="cover" folder={`stores/${storeId}`} value={s.images ?? []} onChange={(images) => patch(i, { images })} /></Field></div>
                )}
                {s.type === "banner" && (
                  <>
                    <Field label="Opens deal (optional)" hint="Only your own deals can be linked">
                      <Select value={s.link ?? ""} onChange={(e) => patch(i, { link: e.target.value })}>
                        <option value="">No link</option>
                        {coupons.filter((c) => c.status === "published" || c.id === s.link).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                      </Select>
                    </Field>
                    <Field label="Image" group><ImageUpload spec="banner" folder={`stores/${storeId}`} value={s.imageUrl ? [s.imageUrl] : []} onChange={(v) => patch(i, { imageUrl: v[0] ?? "" })} /></Field>
                  </>
                )}
              </div>
            )}
          </Card>
        );
      })}
      <div className="flex gap-2">
        <Select style={{ width: "auto" }} value={addType} onChange={(e) => setAddType(e.target.value as Type)}>
          {ADDABLE.map((t) => <option key={t} value={t}>{LABEL[t]}</option>)}
        </Select>
        <Button variant="secondary" onClick={() => change([...sections, { id: `${addType}-${Date.now()}`, type: addType, enabled: true }])}>+ Add section</Button>
      </div>
      </div>
      <div className="shrink-0 xl:sticky xl:top-4">
        <p className="mb-2 text-sm font-medium text-zinc-600">Preview (not published yet)</p>
        <StorePagePreview storeId={storeId} store={store} sections={sections} />
      </div>
      </div>
    </>
  );
}
