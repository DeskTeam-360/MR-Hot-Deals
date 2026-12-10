"use client";

import { addDoc, collection, deleteDoc, doc, orderBy, setDoc, updateDoc, where } from "firebase/firestore";
import { Fragment, useState } from "react";
import { CategoriesPreview } from "@/components/CategoriesPreview";
import { DealPicker } from "@/components/DealPicker";
import { ImageUpload } from "@/components/ImageUpload";
import { Button, Card, ErrorText, Field, Input, PageTitle, Table, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { useCollection, useDoc } from "@/lib/hooks";

type Cat = { name: string; imageUrl?: string | null; order: number; isActive: boolean; featuredCouponIds?: string[] };

export default function CategoriesPage() {
  const { data } = useCollection<Cat>(Col.categories, [orderBy("order")]);
  const { data: live } = useCollection<{ title: string; storeId: string; categoryIds?: string[] }>(Col.coupons, [where("status", "==", "published")]);
  const [name, setName] = useState("");
  const [image, setImage] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const { data: layoutDoc } = useDoc<{ layout?: "grid" | "column" }>(`${Col.appConfig}/categories`);
  const layout = layoutDoc?.layout ?? "grid";
  const setLayout = (l: "grid" | "column") => run(() => setDoc(doc(fb().db, Col.appConfig, "categories"), { layout: l }, { merge: true }));
  const { busy, error, run } = useAction();
  const upd = (id: string, v: Partial<Cat>) => run(() => updateDoc(doc(fb().db, Col.categories, id), v));

  return (
    <>
      <PageTitle>Categories</PageTitle>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_auto]">
      <div className="min-w-0">
      <Card title="How categories look in the app">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex overflow-hidden rounded-lg ring-1 ring-inset ring-zinc-300">
            {([["grid", "Show as grid"], ["column", "Show as column"]] as const).map(([k, label]) => (
              <button key={k} type="button" disabled={busy} onClick={() => setLayout(k)}
                className={`px-4 py-2 text-sm font-medium ${layout === k ? "bg-brand-600 text-white" : "bg-white text-zinc-700 hover:bg-zinc-50"}`}>{label}</button>
            ))}
          </div>
          <p className="text-xs text-zinc-500">Grid: two categories per row. Column: one wide card per row.</p>
        </div>
      </Card>
      <Card title="Add category">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await addDoc(collection(fb().db, Col.categories), { name: name.trim(), imageUrl: image[0] ?? null, order: data.length, isActive: true });
            setName(""); setImage([]);
          });
        }}>
          <Input className="max-w-xs" required placeholder="Name, e.g. Food & Drink" value={name} onChange={(e) => setName(e.target.value)} />
          <Button disabled={busy}>Add</Button>
          <div className="w-full">
            <Field label="Image (optional)" group><ImageUpload folder="categories" spec="category" value={image} onChange={setImage} /></Field>
          </div>
        </form>
        <ErrorText>{error}</ErrorText>
      </Card>
      <Card>
        <Table head={["Order", "Image", "Name", "Live deals", "Slider deals", "Active", ""]} empty={!data.length}>
          {data.map((c) => (
            <Fragment key={c.id}>
            <tr>
              <td><Input type="number" className="w-20" defaultValue={c.order} onBlur={(e) => upd(c.id, { order: Number(e.target.value) })} /></td>
              <td><ImageUpload compact folder="categories" spec="category" value={c.imageUrl ? [c.imageUrl] : []} onChange={(urls) => upd(c.id, { imageUrl: urls[0] ?? null })} /></td>
              <td><Input defaultValue={c.name} onBlur={(e) => e.target.value !== c.name && upd(c.id, { name: e.target.value })} /></td>
              <td>{live.filter((d) => d.categoryIds?.includes(c.id)).length}</td>
              <td>
                <Button variant="secondary" onClick={() => setOpenId(openId === c.id ? null : c.id)}>
                  {(c.featuredCouponIds ?? []).length} picked · {openId === c.id ? "Close" : "Edit"}
                </Button>
              </td>
              <td><input type="checkbox" checked={c.isActive} onChange={(e) => upd(c.id, { isActive: e.target.checked })} /></td>
              <td className="text-right">
                <Button variant="danger" onClick={() => confirm(`Delete ${c.name}?`) && run(() => deleteDoc(doc(fb().db, Col.categories, c.id)))}>Delete</Button>
              </td>
            </tr>
            {openId === c.id && (
              <tr>
                <td colSpan={7} className="bg-zinc-50 p-4">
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
        <p className="mb-2 text-sm font-semibold text-zinc-500">App preview</p>
        <CategoriesPreview categories={data} layout={layout} />
      </div>
      </div>
    </>
  );
}
