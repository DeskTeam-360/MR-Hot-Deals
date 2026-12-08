import { Panel } from "@/components/Panel";
import { RequireRole } from "@/lib/auth";

export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["merchant_owner", "merchant_staff"]}>
      <Panel
        title="Merchant Portal"
        nav={[
          { href: "/merchant", label: "Dashboard", icon: "home" },
          { href: "/merchant/profile", label: "Store Profile", icon: "settings" },
          { href: "/merchant/coupons", label: "My Deals", icon: "ticket" },
          { href: "/merchant/locations", label: "Locations", icon: "pin" },
          { href: "/merchant/staff", label: "Staff", icon: "users" },
          { href: "/merchant/redemptions", label: "Redemptions", icon: "check" },
          { href: "/merchant/payouts", label: "Balance & Payouts", icon: "wallet" },
        ]}
      >
        {children}
      </Panel>
    </RequireRole>
  );
}
