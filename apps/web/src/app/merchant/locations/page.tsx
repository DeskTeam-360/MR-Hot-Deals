"use client";

import { PageTitle } from "@/components/ui";
import { LocationsManager } from "@/components/LocationsManager";
import { useAuth } from "@/lib/auth";

export default function LocationsPage() {
  const { storeId, role } = useAuth();
  if (!storeId) return null;
  return (
    <>
      <PageTitle>Locations</PageTitle>
      <LocationsManager storeId={storeId} readOnly={role !== "merchant_owner"} />
    </>
  );
}
