import type { Metadata } from "next";
import { Panel } from "@/components/Panel";
import { RequireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["admin"]}>
      <Panel
        title="Admin"
        nav={[
          { href: "/admin", label: "Dashboard", icon: "home" },
          { href: "/admin/reports", label: "Reports", icon: "chart" },
          { href: "/admin/applications", label: "Applications", icon: "inbox", group: "Merchants" },
          { href: "/admin/stores", label: "Stores", icon: "store", group: "Merchants" },
          { href: "/admin/members", label: "Members", icon: "users", group: "Merchants" },
          { href: "/admin/coupons", label: "Coupons", icon: "ticket", group: "Merchants" },
          { href: "/admin/campaigns", label: "Campaigns", icon: "megaphone", group: "Marketing" },
          { href: "/admin/home", label: "App Home", icon: "phone", group: "Marketing" },
          { href: "/admin/categories", label: "Categories", icon: "grid", group: "Marketing" },
          { href: "/admin/notifications", label: "Notifications", icon: "bell", group: "Marketing" },
          { href: "/admin/orders", label: "Orders", icon: "receipt", group: "Sales" },
          { href: "/admin/payouts", label: "Payouts", icon: "wallet", group: "Sales" },
          { href: "/admin/users", label: "Users", icon: "users", group: "Settings" },
          { href: "/admin/areas", label: "Areas", icon: "pin", group: "Settings" },
          { href: "/admin/subscription", label: "Membership", icon: "wallet", group: "Settings" },
          { href: "/admin/audit", label: "Audit Log", icon: "clock", group: "Settings" },
          { href: "/admin/trash", label: "Trash", icon: "trash", group: "Settings" },
          { href: "/merchant", label: "Switch to merchant", icon: "store", group: "Merchant view" },
        ]}
      >
        {children}
      </Panel>
    </RequireRole>
  );
}
