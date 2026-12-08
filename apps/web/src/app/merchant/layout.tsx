import { Panel } from "@/components/Panel";
import { RequireRole } from "@/lib/auth";

export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["merchant_owner", "merchant_staff"]}>
      <Panel
        title="Merchant Portal"
        nav={[
          { href: "/merchant", label: "Dashboard", icon: "home" },
          { href: "/merchant/scan", label: "Redeem", icon: "scan" },
          { href: "/merchant/reports", label: "Reports", icon: "chart" },
          { href: "/merchant/coupons", label: "My Deals", icon: "ticket", group: "My store" },
          { href: "/merchant/profile", label: "Store Profile", icon: "settings", group: "My store" },
          { href: "/merchant/locations", label: "Locations", icon: "pin", group: "My store" },
          { href: "/merchant/staff", label: "Staff", icon: "users", group: "My store" },
          { href: "/merchant/redemptions", label: "Redemptions", icon: "check", group: "Finance" },
          { href: "/merchant/payouts", label: "Balance & Payouts", icon: "wallet", group: "Finance" },
          { href: "/merchant/statement", label: "Statements", icon: "receipt", group: "Finance" },
        ]}
      >
        {children}
      </Panel>
    </RequireRole>
  );
}
