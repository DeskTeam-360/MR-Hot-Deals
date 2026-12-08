"use client";

import { doc, updateDoc } from "firebase/firestore";
import type { LocationDoc } from "./LocationsManager";
import type { StoreDoc } from "./StoreForm";
import { Badge, Button, Card, ErrorText, useAction } from "./ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { useCollection, type WithId } from "@/lib/hooks";
import { isReady, onboardingChecklist } from "@/lib/onboarding";

/** Checklist card. Admin can switch publishing on/off; merchants see progress. */
export function Onboarding({ store, admin }: { store: WithId<StoreDoc>; admin?: boolean }) {
  const { data: locations, loading } = useCollection<LocationDoc>(`${Col.stores}/${store.id}/${Col.locations}`, [], [store.id]);
  const { busy, error, run } = useAction();
  if (loading) return null;
  const items = onboardingChecklist(store, locations);
  const ready = isReady(items);
  const required = items.filter((i) => i.required);
  if (!admin && ready && store.canPublish) return null;

  const setPublish = (v: boolean) => {
    if (v && !ready && !confirm("The checklist is not complete. Allow publishing anyway?")) return;
    run(() => updateDoc(doc(fb().db, Col.stores, store.id), { canPublish: v }));
  };

  return (
    <Card
      title="Onboarding checklist"
      description={`${required.filter((i) => i.done).length} of ${required.length} required steps done`}
      actions={<>
        <Badge tone={store.canPublish ? "green" : "amber"}>{store.canPublish ? "publishing allowed" : "publishing not allowed"}</Badge>
        {admin && <Button variant={store.canPublish ? "danger" : "primary"} disabled={busy} onClick={() => setPublish(!store.canPublish)}>
          {store.canPublish ? "Revoke publishing" : "Allow publishing"}
        </Button>}
      </>}
    >
      <ul className="grid sm:grid-cols-2 gap-2 text-sm">
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-2">
            <span className={`grid h-5 w-5 place-items-center rounded-full text-xs ${i.done ? "bg-emerald-100 text-emerald-700" : "bg-zinc-100 text-zinc-400"}`}>{i.done ? "✓" : ""}</span>
            <span className={i.done ? "text-zinc-500" : "text-zinc-900"}>{i.label}{!i.required && <span className="text-zinc-400"> (optional)</span>}</span>
          </li>
        ))}
      </ul>
      {!admin && !store.canPublish && <p className="mt-3 text-sm text-zinc-500">{ready ? "All set. The Mr. Hot Deals team will enable publishing soon." : "Complete the required steps so your deals can go live."}</p>}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
