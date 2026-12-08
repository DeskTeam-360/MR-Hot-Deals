import { Panel } from "@/components/Panel";
import { RequireRole } from "@/lib/auth";

export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["merchant_owner", "merchant_staff"]}>
      <Panel
        title="Merchant Portal"
        nav={[
          { href: "/merchant", label: "Dashboard" },
          { href: "/merchant/profile", label: "Store Profile" },
          { href: "/merchant/coupons", label: "My Deals" },
          { href: "/merchant/locations", label: "Locations" },
          { href: "/merchant/staff", label: "Staff" },
          { href: "/merchant/redemptions", label: "Redemptions" },
          { href: "/merchant/payouts", label: "Balance & Payouts" },
        ]}
      >
        {children}
      </Panel>
    </RequireRole>
  );
}
