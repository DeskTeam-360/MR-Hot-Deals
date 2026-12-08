"use client";

import { useRouter } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { CouponForm } from "@/components/CouponForm";
import { useAuth } from "@/lib/auth";

export default function NewDealPage() {
  const { storeId } = useAuth();
  const router = useRouter();
  if (!storeId) return null;
  return (
    <>
      <PageTitle>New deal</PageTitle>
      <p className="text-sm text-neutral-600 mb-4">New deals are reviewed by the Mr. Hot Deals team before they go live.</p>
      <Card><CouponForm mode="merchant" storeId={storeId} onSaved={() => router.replace("/merchant/coupons")} /></Card>
    </>
  );
}
