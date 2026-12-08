import { Panel } from "@/components/Panel";

// TODO: guard with an auth check (custom claim role === "admin").
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Panel
      title="Admin"
      nav={[
        { href: "/admin", label: "Dashboard" },
        { href: "/admin/applications", label: "Merchant Applications" },
        { href: "/admin/stores", label: "Stores" },
        { href: "/admin/coupons", label: "Coupon Review" },
        { href: "/admin/campaigns", label: "Campaigns" },
        { href: "/admin/categories", label: "Categories" },
        { href: "/admin/payouts", label: "Payouts" },
      ]}
    >
      {children}
    </Panel>
  );
}
