"use client";

import { limit, where } from "firebase/firestore";
import { Col } from "./collections";
import { money } from "./format";
import { useCollection } from "./hooks";

export const USAGE_LABEL: Record<string, string> = {
  any: "Any use", both: "Dine-in or takeout", dineIn: "Dine-in only", takeout: "Takeout only",
};

/** What the customer saves: original value minus the price they pay. */
export const saving = (c: { price?: number; faceValue?: number | null }) => Math.max(0, (c.faceValue ?? 0) - (c.price ?? 0));

/** Per-deal sales for one store, counted from the coupons customers hold (refunded ones excluded). */
export function useSales(storeId: string | null | undefined) {
  const { data } = useCollection<{ couponId: string; status: string; redeemedAt?: unknown }>(
    storeId ? Col.userCoupons : null, [where("storeId", "==", storeId), limit(5000)], [storeId]);
  const sold: Record<string, number> = {};
  const redeemed: Record<string, number> = {};
  for (const u of data) {
    if (u.status === "refunded") continue;
    sold[u.couponId] = (sold[u.couponId] ?? 0) + 1;
    if (u.redeemedAt) redeemed[u.couponId] = (redeemed[u.couponId] ?? 0) + 1;
  }
  return { sold, redeemed };
}

export function SoldCell({ sold, quota }: { sold: number; quota?: number | null }) {
  if (!quota) return <span>{sold} sold</span>;
  const pct = Math.min(100, Math.round((sold / quota) * 100));
  return (
    <div className="min-w-36">
      <div className="text-xs">{sold} of {quota} sold · {Math.max(0, quota - sold)} left</div>
      <div className="mt-1 h-1.5 rounded bg-zinc-100"><div className="h-1.5 rounded bg-brand-600" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export function PriceCell({ price, faceValue }: { price?: number; faceValue?: number | null }) {
  const save = saving({ price, faceValue });
  return (
    <div>
      <div>{price ? money(price) : "Free"}</div>
      {save > 0 && <div className="text-xs text-zinc-500"><s>{money(faceValue ?? 0)}</s> · save {money(save)}</div>}
    </div>
  );
}
