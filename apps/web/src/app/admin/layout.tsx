import { Panel } from "@/components/Panel";
import { RequireRole } from "@/lib/auth";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["admin"]}>
      <Panel
        title="Admin"
        nav={[
          { href: "/admin", label: "Dashboard", icon: "home" },
          { href: "/admin/reports", label: "Reports", icon: "chart" },
          { href: "/admin/applications", label: "Applications", icon: "inbox" },
          { href: "/admin/stores", label: "Stores", icon: "store" },
          { href: "/admin/coupons", label: "Coupons", icon: "ticket" },
          { href: "/admin/campaigns", label: "Campaigns", icon: "megaphone" },
          { href: "/admin/categories", label: "Categories", icon: "grid" },
          { href: "/admin/users", label: "Users", icon: "users" },
          { href: "/admin/orders", label: "Orders", icon: "receipt" },
          { href: "/admin/payouts", label: "Payouts", icon: "wallet" },
          { href: "/admin/areas", label: "Areas", icon: "pin" },
          { href: "/admin/home", label: "App Home", icon: "phone" },
          { href: "/admin/notifications", label: "Notifications", icon: "bell" },
          { href: "/admin/audit", label: "Audit Log", icon: "clock" },
        ]}
      >
        {children}
      </Panel>
    </RequireRole>
  );
}
