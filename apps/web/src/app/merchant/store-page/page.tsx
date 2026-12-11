"use client";

import { StorePageEditor } from "@/components/StorePageEditor";
import { useAuth } from "@/lib/auth";

export default function StorePagePage() {
  const { storeId, role } = useAuth();
  if (!storeId) return <p className="text-zinc-500">Loading…</p>;
  if (role !== "merchant_owner") return <p className="text-zinc-600">Only the store owner can edit the store page.</p>;
  return <StorePageEditor storeId={storeId} />;
}
