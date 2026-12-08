"use client";

import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import type { StoreDoc } from "./StoreForm";
import { Button, Card, ErrorText, useAction } from "./ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { money } from "@/lib/format";
import type { WithId } from "@/lib/hooks";

/** Admin: take a store off the app, or soft delete it. */
export function StoreActions({ store }: { store: WithId<StoreDoc> }) {
  const router = useRouter();
  const { busy, error, run } = useAction();
  const live = store.status === "approved";
  const owed = store.balance ?? 0;
  const update = (data: Record<string, unknown>) => updateDoc(doc(fb().db, Col.stores, store.id), data);

  const toggle = () => {
    const ask = live
      ? `Unpublish "${store.name}"? The store and its deals disappear from the app and coupons cannot be redeemed until you publish it again.`
      : `Publish "${store.name}"? It becomes visible in the app.`;
    if (confirm(ask)) run(() => update({ status: live ? "suspended" : "approved" }));
  };
  const remove = () => {
    if (!confirm(`Delete "${store.name}"? It disappears from the app and the portal, and customers can no longer use its coupons. This cannot be undone from the website.`)) return;
    run(async () => {
      await update({ status: "deleted", deletedAt: serverTimestamp() });
      router.push("/admin/stores");
    });
  };

  return (
    <Card title="Visibility">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-zinc-600">
          {live ? "This store is visible in the app." : "This store is hidden from the app."}
          {owed > 0 && ` It can be deleted after the ${money(owed)} still owed to it has been paid out.`}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={busy} onClick={toggle}>{live ? "Unpublish store" : "Publish store"}</Button>
          <Button variant="danger" disabled={busy || owed > 0} onClick={remove}>Delete store</Button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
