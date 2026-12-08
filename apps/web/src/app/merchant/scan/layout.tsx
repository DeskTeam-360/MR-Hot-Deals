"use client";

import { useAuth } from "@/lib/auth";

/** Redemptions must be done by the store's own staff, never from the admin view. */
export default function ScanLayout({ children }: { children: React.ReactNode }) {
  const { actingAsAdmin } = useAuth();
  if (actingAsAdmin) return <p className="text-zinc-600">Redeeming coupons is only available to the store&apos;s own staff.</p>;
  return <>{children}</>;
}
