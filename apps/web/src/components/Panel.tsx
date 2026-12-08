"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { logout, useAuth } from "@/lib/auth";

export type NavItem = { href: string; label: string };

/** Sidebar layout shared by the admin and merchant areas. */
export function Panel({ title, nav, children }: { title: string; nav: NavItem[]; children: ReactNode }) {
  const path = usePathname();
  const { user } = useAuth();
  return (
    <div className="min-h-screen md:flex bg-neutral-50 text-neutral-900">
      <aside className="md:w-60 shrink-0 bg-[#D7092B] text-white p-4 md:p-5">
        <div className="text-2xl font-black italic">Mr. Hot Deals</div>
        <div className="text-xs uppercase tracking-wide opacity-80 mb-4 md:mb-6">{title}</div>
        <nav className="flex md:flex-col gap-1 overflow-x-auto">
          {nav.map((n) => {
            const active = n.href === path || (n.href.split("/").length > 2 && path.startsWith(n.href));
            return (
              <Link key={n.href} href={n.href}
                className={`whitespace-nowrap rounded px-3 py-2 text-sm ${active ? "bg-white/25" : "hover:bg-white/15"}`}>
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 text-xs opacity-90 break-all">{user?.email}</div>
        <button onClick={logout} className="mt-1 text-xs underline">Sign out</button>
      </aside>
      <main className="flex-1 p-4 md:p-8 min-w-0">{children}</main>
    </div>
  );
}
