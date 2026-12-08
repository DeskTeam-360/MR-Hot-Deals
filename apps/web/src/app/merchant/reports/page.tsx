"use client";

import { Reports } from "@/components/Reports";
import { useAuth } from "@/lib/auth";

export default function MerchantReportsPage() {
  const { storeId, role } = useAuth();
  if (role !== "merchant_owner") return <p>Only the store owner can see reports.</p>;
  return storeId ? <Reports storeId={storeId} /> : null;
}
