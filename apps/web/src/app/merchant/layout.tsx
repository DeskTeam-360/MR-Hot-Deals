import type { Metadata } from "next";
import { MerchantScope } from "@/components/MerchantScope";
import type { NavItem } from "@/components/Panel";
import { RequireRole } from "@/lib/auth";

const NAV: NavItem[] = [
  { href: "/merchant", label: "Dashboard", icon: "home" },
  { href: "/merchant/scan", label: "Redeem", icon: "scan" },
  { href: "/merchant/reports", label: "Reports", icon: "chart" },
  { href: "/merchant/coupons", label: "My Deals", icon: "ticket", group: "My store" },
  { href: "/merchant/profile", label: "Store Profile", icon: "settings", group: "My store" },
  { href: "/merchant/plans", label: "Memberships", icon: "wallet", group: "My store" },
  { href: "/merchant/members", label: "Members", icon: "users", group: "My store" },
  { href: "/merchant/reviews", label: "Reviews", icon: "users", group: "My store" },
  { href: "/merchant/store-page", label: "Store Page", icon: "settings", group: "My store" },
  { href: "/merchant/locations", label: "Locations", icon: "pin", group: "My store" },
  { href: "/merchant/staff", label: "Staff", icon: "users", group: "My store" },
  { href: "/merchant/redemptions", label: "Redemptions", icon: "check", group: "Finance" },
  { href: "/merchant/payouts", label: "Balance & Payouts", icon: "wallet", group: "Finance" },
  { href: "/merchant/statement", label: "Statements", icon: "receipt", group: "Finance" },
];

export const metadata: Metadata = { title: "Merchant", robots: { index: false, follow: false } };

export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["merchant_owner", "merchant_staff", "admin"]}>
      <MerchantScope nav={NAV}>{children}</MerchantScope>
    </RequireRole>
  );
}
