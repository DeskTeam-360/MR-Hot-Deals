import { Panel } from "@/components/Panel";
import { RequireRole } from "@/lib/auth";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["admin"]}>
      <Panel
        title="Admin"
        nav={[
          { href: "/admin", label: "Dashboard", icon: "home" },
          { href: "/admin/applications", label: "Applications", icon: "inbox" },
          { href: "/admin/stores", label: "Stores", icon: "store" },
          { href: "/admin/coupons", label: "Coupons", icon: "ticket" },
          { href: "/admin/campaigns", label: "Campaigns", icon: "megaphone" },
          { href: "/admin/categories", label: "Categories", icon: "grid" },
          { href: "/admin/payouts", label: "Payouts", icon: "wallet" },
        ]}
      >
        {children}
      </Panel>
    </RequireRole>
  );
}
