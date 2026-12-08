"use client";

import { Card, PageTitle } from "@/components/ui";
import { StoreForm, type StoreDoc } from "@/components/StoreForm";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { useDoc } from "@/lib/hooks";

export default function ProfilePage() {
  const { storeId, role } = useAuth();
  const { data: store } = useDoc<StoreDoc>(storeId ? `${Col.stores}/${storeId}` : null);
  if (!store) return <p>Loading…</p>;
  return (
    <>
      <PageTitle>Store profile</PageTitle>
      {role === "merchant_owner"
        ? <Card><StoreForm key={store.id} store={store} /></Card>
        : <p className="text-neutral-600">Only the store owner can edit the profile.</p>}
    </>
  );
}
