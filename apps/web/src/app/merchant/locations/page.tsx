"use client";

import { PageTitle } from "@/components/ui";
import { LocationsManager } from "@/components/LocationsManager";
import type { StoreDoc } from "@/components/StoreForm";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { useDoc } from "@/lib/hooks";

export default function LocationsPage() {
  const { storeId, role } = useAuth();
  const { data: store } = useDoc<StoreDoc>(storeId ? `${Col.stores}/${storeId}` : null);
  if (!storeId) return null;
  return (
    <>
      <PageTitle>Locations</PageTitle>
      <LocationsManager storeId={storeId} store={store} readOnly={role !== "merchant_owner"} />
    </>
  );
}
