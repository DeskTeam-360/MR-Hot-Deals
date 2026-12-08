import { Panel } from "@/components/Panel";

// TODO: guard with an auth check (role merchant_owner / merchant_staff, scoped to claims.storeId).
export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  return (
    <Panel
      title="Merchant Portal"
      nav={[
        { href: "/merchant", label: "Dashboard" },
        { href: "/merchant/coupons", label: "My Deals" },
        { href: "/merchant/locations", label: "Locations" },
        { href: "/merchant/staff", label: "Staff" },
        { href: "/merchant/redemptions", label: "Redemptions" },
        { href: "/merchant/payouts", label: "Balance & Payouts" },
      ]}
    >
      {children}
    </Panel>
  );
}
