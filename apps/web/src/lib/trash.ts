import { deleteDoc, deleteField, doc, runTransaction, serverTimestamp, updateDoc, writeBatch, type Timestamp } from "firebase/firestore";
import { Col } from "./collections";
import { call, fb } from "./firebase";

/** Deals people still hold go "retiring" first and reach the trash once nobody holds them. */
export async function retire(couponId: string) {
  const r = await call<{ trashed: boolean; holders: number }>("retireDeal", { couponId });
  if (!r.trashed) alert(`${r.holders} customer(s) still hold this deal. It is hidden from the app and moves to Trash once they have used it or it expires.`);
}

/**
 * Soft delete: the document moves to `trash` and can be put back from Admin > Trash.
 * Because it leaves its collection, neither the apps nor the website need to filter it out.
 */
export type Trashed = { kind: string; label: string; path: string; data: Record<string, unknown>; storeId?: string | null; deletedAt?: Timestamp };

const entry = (kind: string, label: string, path: string, data: object, storeId: string | null) => ({
  kind, label, path, data, storeId, deletedAt: serverTimestamp(), deletedBy: fb().auth.currentUser?.uid ?? null,
});

export async function moveToTrash(kind: string, label: string, path: string, data: { id?: string }, storeId: string | null = null) {
  const db = fb().db;
  const { id: _id, parentId: _parent, ...fields } = data as { id?: string; parentId?: string };
  const batch = writeBatch(db);
  batch.set(doc(db, "trash", path.replace(/\//g, "__")), entry(kind, label, path, fields, storeId));
  batch.delete(doc(db, path));
  await batch.commit();
}

export async function restoreFromTrash(id: string) {
  const db = fb().db;
  await runTransaction(db, async (tx) => {
    const ref = doc(db, "trash", id);
    const item = (await tx.get(ref)).data() as Trashed | undefined;
    if (!item) throw new Error("This item is no longer in the trash.");
    if (item.kind === "deal") {
      const store = (await tx.get(doc(db, Col.stores, String(item.data.storeId)))).data();
      if (!store || store.status === "deleted") throw new Error("Restore the store first: it is deleted or in the trash.");
    }
    const target = doc(db, item.path);
    if ((await tx.get(target)).exists()) throw new Error("Something with the same ID already exists.");
    tx.set(target, item.data);
    tx.delete(ref);
  });
}

/** Erases a trashed item for good. */
export const deleteForever = (id: string) => deleteDoc(doc(fb().db, "trash", id));

/** Stores keep their document and are flagged instead; they come back unpublished. */
export const restoreStore = (id: string) =>
  updateDoc(doc(fb().db, Col.stores, id), { status: "suspended", deletedAt: deleteField() });
