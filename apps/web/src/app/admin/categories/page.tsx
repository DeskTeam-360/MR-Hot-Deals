"use client";

import { addDoc, collection, deleteDoc, doc, orderBy, updateDoc } from "firebase/firestore";
import { useState } from "react";
import { CategoriesPreview } from "@/components/CategoriesPreview";
import { ImageUpload } from "@/components/ImageUpload";
import { Button, Card, ErrorText, Field, Input, PageTitle, Table, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";

type Cat = { name: string; icon?: string | null; imageUrl?: string | null; order: number; isActive: boolean };

export default function CategoriesPage() {
  const { data } = useCollection<Cat>(Col.categories, [orderBy("order")]);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [image, setImage] = useState<string[]>([]);
  const { busy, error, run } = useAction();
  const upd = (id: string, v: Partial<Cat>) => run(() => updateDoc(doc(fb().db, Col.categories, id), v));

  return (
    <>
      <PageTitle>Categories</PageTitle>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_auto]">
      <div className="min-w-0">
      <Card title="Add category">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await addDoc(collection(fb().db, Col.categories), { name: name.trim(), icon: icon || null, imageUrl: image[0] ?? null, order: data.length, isActive: true });
            setName(""); setIcon(""); setImage([]);
          });
        }}>
          <Input className="max-w-xs" required placeholder="Name, e.g. Food & Drink" value={name} onChange={(e) => setName(e.target.value)} />
          <Input className="max-w-xs" placeholder="Material icon name, e.g. restaurant" value={icon} onChange={(e) => setIcon(e.target.value)} />
          <Button disabled={busy}>Add</Button>
          <div className="w-full">
            <Field label="Image (optional)" group><ImageUpload folder="categories" spec="category" value={image} onChange={setImage} /></Field>
          </div>
        </form>
        <ErrorText>{error}</ErrorText>
      </Card>
      <Card>
        <Table head={["Order", "Image", "Name", "Icon", "Active", ""]} empty={!data.length}>
          {data.map((c) => (
            <tr key={c.id}>
              <td><Input type="number" className="w-20" defaultValue={c.order} onBlur={(e) => upd(c.id, { order: Number(e.target.value) })} /></td>
              <td><ImageUpload compact folder="categories" spec="category" value={c.imageUrl ? [c.imageUrl] : []} onChange={(urls) => upd(c.id, { imageUrl: urls[0] ?? null })} /></td>
              <td><Input defaultValue={c.name} onBlur={(e) => e.target.value !== c.name && upd(c.id, { name: e.target.value })} /></td>
              <td><Input defaultValue={c.icon ?? ""} onBlur={(e) => upd(c.id, { icon: e.target.value || null })} /></td>
              <td><input type="checkbox" checked={c.isActive} onChange={(e) => upd(c.id, { isActive: e.target.checked })} /></td>
              <td className="text-right">
                <Button variant="danger" onClick={() => confirm(`Delete ${c.name}?`) && run(() => deleteDoc(doc(fb().db, Col.categories, c.id)))}>Delete</Button>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      </div>
      <div className="xl:sticky xl:top-6">
        <p className="mb-2 text-sm font-semibold text-zinc-500">App preview</p>
        <CategoriesPreview categories={data} />
      </div>
      </div>
    </>
  );
}
