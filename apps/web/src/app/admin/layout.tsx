import { Panel } from "@/components/Panel";
import { RequireRole } from "@/lib/auth";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["admin"]}>
      <Panel
        title="Admin"
        nav={[
          { href: "/admin", label: "Dashboard" },
          { href: "/admin/applications", label: "Merchant Applications" },
          { href: "/admin/stores", label: "Stores" },
          { href: "/admin/coupons", label: "Coupons" },
          { href: "/admin/campaigns", label: "Campaigns" },
          { href: "/admin/categories", label: "Categories" },
          { href: "/admin/payouts", label: "Payouts" },
        ]}
      >
        {children}
      </Panel>
    </RequireRole>
  );
}
