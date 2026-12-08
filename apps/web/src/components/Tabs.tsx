"use client";

/** Underlined tab bar. */
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[] }) {
  return (
    <div className="mb-6 flex flex-wrap gap-1 border-b border-zinc-200">
      {items.map(([key, label]) => (
        <button key={key} onClick={() => onChange(key)}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold ${value === key ? "border-brand-600 text-brand-700" : "border-transparent text-zinc-500 hover:text-zinc-800"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export const COUPON_TABS = [["deals", "Deals"], ["redeemed", "Redeemed"], ["open", "Not redeemed"]] as const;
export type CouponTab = (typeof COUPON_TABS)[number][0];
