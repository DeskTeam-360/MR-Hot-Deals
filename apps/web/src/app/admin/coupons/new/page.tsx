"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Card, PageTitle } from "@/components/ui";
import { CouponForm } from "@/components/CouponForm";

function NewCoupon() {
  const router = useRouter();
  const storeId = useSearchParams().get("storeId") ?? undefined;
  return (
    <>
      <PageTitle>New deal</PageTitle>
      <Card><CouponForm mode="admin" storeId={storeId} onSaved={() => router.replace("/admin/coupons")} /></Card>
    </>
  );
}

export default function Page() {
  return <Suspense><NewCoupon /></Suspense>;
}
