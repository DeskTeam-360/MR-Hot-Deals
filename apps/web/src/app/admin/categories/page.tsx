"use client";

import { collection, doc, orderBy, where, writeBatch } from "firebase/firestore";
import { Fragment, useEffect, useState } from "react";
import { CategoriesPreview } from "@/components/CategoriesPreview";
import { DealPicker } from "@/components/DealPicker";
import { ImageUpload } from "@/components/ImageUpload";
import { Button, Card, ErrorText, Field, Input, PageTitle, Table, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { moveToTrash } from "@/lib/trash";
import { useCollection, type WithId } from "@/lib/hooks";

type Cat = { name: string; imageUrl?: string | null; gridImageUrl?: string | null; chipColor?: string | null; order: number; isActive: boolean; featuredCouponIds?: string[] };
type Row = WithId<Cat>;
const isNew = (id: string) => id.startsWith("new-");

/** Everything on this page is a draft until "Publish changes" is pressed. */
export default function CategoriesPage() {
  const { data } = useCollection<Cat>(Col.categories, [orderBy("order")]);
  const { data: live } = useCollection<{ title: string; storeId: string; categoryIds?: string[] }>(Col.coupons, [where("status", "==", "published")]);

  const [rows, setRows] = useState<Row[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [published, setPublished] = useState(false);
  const [name, setName] = useState("");
  const [image, setImage] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  // Follow the live data until the admin starts editing.
  useEffect(() => {
    if (dirty) return;
    setRows(data.map((c) => ({ ...c })));
    setRemoved([]);
  }, [data, dirty]);

  // Don't lose unpublished edits by accident.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (fn: () => void) => { fn(); setDirty(true); setPublished(false); };
  const upd = (id: string, v: Partial<Cat>) => edit(() => setRows((r) => r.map((c) => (c.id === id ? { ...c, ...v } : c))));
  const shown = [...rows].sort((a, b) => a.order - b.order);

  const add = () => edit(() => {
    setRows((r) => [...r, { id: `new-${Date.now()}`, name: name.trim(), imageUrl: image[0] ?? null, order: r.length, isActive: true }]);
    setName(""); setImage([]);
  });
  const remove = (c: Row) => confirm(`Delete ${c.name}? It goes to Trash when you publish.`) && edit(() => {
    setRows((r) => r.filter((x) => x.id !== c.id));
    if (!isNew(c.id)) setRemoved((x) => [...x, c.id]);
  });
  const discard = () => { setDirty(false); setPublished(false); };

  const publish = () => run(async () => {
    const db = fb().db;
    const batch = writeBatch(db);
    for (const id of removed) {
      const was = data.find((d) => d.id === id);
      if (was) await moveToTrash("category", was.name, `${Col.categories}/${id}`, was);
    }
    for (const c of rows) {
      const fields = { name: c.name.trim(), imageUrl: c.imageUrl ?? null, gridImageUrl: c.gridImageUrl ?? null, chipColor: c.chipColor ?? null, order: c.order, isActive: c.isActive, featuredCouponIds: c.featuredCouponIds ?? [] };
      if (isNew(c.id)) batch.set(doc(collection(db, Col.categories)), fields);
      else {
        const was = data.find((d) => d.id === c.id);
        if (!was || JSON.stringify({ ...fields, featuredCouponIds: fields.featuredCouponIds }) !== JSON.stringify({
          name: was.name, imageUrl: was.imageUrl ?? null, gridImageUrl: was.gridImageUrl ?? null, chipColor: was.chipColor ?? null, order: was.order, isActive: was.isActive, featuredCouponIds: was.featuredCouponIds ?? [],
        })) batch.update(doc(db, Col.categories, c.id), fields);
      }
    }
    await batch.commit();
    setDirty(false);
    setPublished(true);
  });

  return (
    <>
      <PageTitle description="Changes stay here as a draft until you publish them. Grid, column or chips is chosen per section in App Home.">Categories</PageTitle>
      {dirty && (
        <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
          <p className="flex-1 text-sm text-amber-900">You have unpublished changes. The app still shows the previous version.</p>
          <Button variant="secondary" disabled={busy} onClick={discard}>Discard</Button>
          <Button disabled={busy} onClick={publish}>{busy ? "Publishing…" : "Publish changes"}</Button>
        </div>
      )}
      {published && <p className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">Published. The app now shows these categories.</p>}
      <ErrorText>{error}</ErrorText>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_auto]">
      <div className="min-w-0">
      <Card title="Add category">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Input className="max-w-xs" required placeholder="Name, e.g. Food & Drink" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit">Add</Button>
          <div className="w-full">
            <Field label="Image (optional)" group><ImageUpload folder="categories" spec="category" value={image} onChange={setImage} /></Field>
          </div>
        </form>
      </Card>
      <Card>
        <Table head={["Order", "Column image (3:1)", "Grid image (4:3)", "Name", "Chip colour", "Live deals", "Slider deals", "Active", ""]} empty={!shown.length}>
          {shown.map((c) => (
            <Fragment key={c.id}>
            <tr>
              <td><Input type="number" className="w-20 min-w-20" value={c.order} onChange={(e) => upd(c.id, { order: Number(e.target.value) })} /></td>
              <td><ImageUpload compact folder="categories" spec="category" value={c.imageUrl ? [c.imageUrl] : []} onChange={(urls) => upd(c.id, { imageUrl: urls[0] ?? null })} /></td>
              <td><ImageUpload compact folder="categories" spec="categoryGrid" value={c.gridImageUrl ? [c.gridImageUrl] : []} onChange={(urls) => upd(c.id, { gridImageUrl: urls[0] ?? null })} /></td>
              <td><Input className="min-w-48" value={c.name} onChange={(e) => upd(c.id, { name: e.target.value })} /></td>
              <td>
                <div className="flex items-center gap-2">
                  <input type="color" aria-label="Chip colour" className="h-8 w-10 cursor-pointer rounded border border-zinc-300" value={c.chipColor ?? "#DC1F3E"} onChange={(e) => upd(c.id, { chipColor: e.target.value })} />
                  <span className="rounded-full border px-2 py-0.5 text-xs font-bold" style={{ color: c.chipColor ?? "#DC1F3E", borderColor: `${c.chipColor ?? "#DC1F3E"}59` }}>{c.name || "Chip"}</span>
                  {c.chipColor && <button type="button" className="text-xs text-zinc-500 hover:underline" onClick={() => upd(c.id, { chipColor: null })}>Reset</button>}
                </div>
              </td>
              <td>{isNew(c.id) ? "—" : live.filter((d) => d.categoryIds?.includes(c.id)).length}</td>
              <td>
                {isNew(c.id) ? <span className="text-xs text-zinc-400">Publish first</span> : (
                  <Button variant="secondary" onClick={() => setOpenId(openId === c.id ? null : c.id)}>
                    {(c.featuredCouponIds ?? []).length} picked · {openId === c.id ? "Close" : "Edit"}
                  </Button>
                )}
              </td>
              <td><input type="checkbox" checked={c.isActive} onChange={(e) => upd(c.id, { isActive: e.target.checked })} /></td>
              <td className="text-right"><Button variant="danger" onClick={() => remove(c)}>Delete</Button></td>
            </tr>
            {openId === c.id && !isNew(c.id) && (
              <tr>
                <td colSpan={9} className="bg-zinc-50 p-4">
                  <p className="mb-2 text-xs text-zinc-500">
                    These deals fill the slider at the top of &quot;{c.name}&quot; in the app, in the order picked. The list below it follows the buyer&apos;s own sorting.
                  </p>
                  <DealPicker label="Slider deals" deals={live.filter((d) => d.categoryIds?.includes(c.id))}
                    value={c.featuredCouponIds ?? []} onChange={(ids) => upd(c.id, { featuredCouponIds: ids })} />
                </td>
              </tr>
            )}
            </Fragment>
          ))}
        </Table>
      </Card>
      </div>
      <div className="xl:sticky xl:top-6">
        <p className="mb-2 text-sm font-semibold text-zinc-500">App preview{dirty ? " (draft)" : ""}</p>
        <CategoriesPreview categories={shown} layout="column" />
      </div>
      </div>
    </>
  );
}
