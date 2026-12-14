"use client";

import { PlansEditor } from "@/components/StorePlans";
import { PageTitle } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function MerchantPlansPage() {
  const { storeId, role } = useAuth();
  if (role !== "merchant_owner" || !storeId) return <p>Only the store owner can manage memberships.</p>;
  return (
    <>
      <PageTitle description="Offer up to three membership plans. Members unlock the deals you mark for their plan; you are credited for every payment, minus commission.">Memberships</PageTitle>
      <PlansEditor storeId={storeId} />
    </>
  );
}
