"use client";

import { sendPasswordResetEmail } from "firebase/auth";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useState, type ReactNode } from "react";
import { logout, useAuth } from "@/lib/auth";
import { fb } from "@/lib/firebase";
import { Wordmark } from "./ui";

export type NavItem = { href: string; label: string; icon?: keyof typeof ICONS; group?: string };

// Minimal stroke icons (24px grid) so the nav reads at a glance.
const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  inbox: "M4 4h16v10h-5l-1.5 2h-3L9 14H4zM4 14v6h16v-6",
  store: "M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M10 20v-5h4v5",
  ticket: "M3 8a2 2 0 0 0 0 4v5h18v-5a2 2 0 0 1 0-4V3H3zM14 3v14",
  megaphone: "M3 10v4h3l7 4V6L6 10zM17 9a3 3 0 0 1 0 6",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  wallet: "M3 7h18v13H3zM3 7l3-4h12l3 4M16 13.5h2",
  pin: "M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  users: "M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  check: "M20 6 9 17l-5-5",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  receipt: "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6",
  phone: "M7 2h10v20H7zM11 18h2",
  bell: "M6 9a6 6 0 0 1 12 0c0 7 3 7 3 8H3c0-1 3-1 3-8M10 20a2 2 0 0 0 4 0",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2",
  scan: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
} as const;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Emails the signed-in user a link to set a new password. */
function ChangePassword({ email }: { email: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const label = { idle: "Change password", sending: "Sending…", sent: "Check your email", failed: "Failed, try again" }[status];
  return (
    <button
      type="button"
      disabled={status === "sending" || status === "sent"}
      className="text-xs text-zinc-500 hover:text-brand-700"
      onClick={() => {
        setStatus("sending");
        sendPasswordResetEmail(fb().auth, email).then(() => setStatus("sent"), () => setStatus("failed"));
      }}
    >
      {label}
    </button>
  );
}

/** App shell shared by the admin and merchant areas: white sidebar, brand-red accents. */
export function Panel({ title, nav, children }: { title: string; nav: NavItem[]; children: ReactNode }) {
  const path = usePathname();
  const { user } = useAuth();
  const isActive = (href: string) => href === path || (href.split("/").length > 2 && path.startsWith(href + "/")) || (href.split("/").length > 2 && path === href);

  return (
    <div className="min-h-screen lg:flex">
      <aside className="print:hidden lg:fixed lg:inset-y-0 lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200 bg-white flex flex-col">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:py-6">
          <div>
            <Wordmark className="text-xl" />
            <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">{title}</div>
          </div>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto px-3 pb-3 lg:pb-0 lg:flex-1 lg:overflow-y-auto lg:overflow-x-hidden">
          {nav.map((n, i) => {
            const active = isActive(n.href);
            const heading = n.group && n.group !== nav[i - 1]?.group ? n.group : null;
            return (
              <Fragment key={n.href}>
              {heading && <div className="hidden lg:block px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">{heading}</div>}
              <Link
                href={n.href}
                className={`group relative flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 lg:py-1.5 text-sm font-medium transition-colors lg:shrink-0 ${
                  active ? "bg-brand-50 text-brand-700" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                {active && <span className="absolute left-0 top-1/2 hidden h-5 w-1 -translate-y-1/2 rounded-r bg-brand-600 lg:block" />}
                {n.icon && <span className={active ? "text-brand-600" : "text-zinc-400 group-hover:text-zinc-600"}><Icon name={n.icon} /></span>}
                {n.label}
              </Link>
              </Fragment>
            );
          })}
        </nav>
        <div className="hidden lg:block border-t border-zinc-100 p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
              {(user?.email ?? "?").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-zinc-800">{user?.email}</div>
              <div className="flex gap-3">
                <button onClick={logout} className="text-xs text-zinc-500 hover:text-brand-700">Sign out</button>
                {user?.email && <ChangePassword email={user.email} />}
              </div>
            </div>
          </div>
        </div>
      </aside>
      <main className="flex-1 min-w-0 lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
        <div className="lg:hidden px-4 pb-8 text-center">
          <button onClick={logout} className="text-sm text-zinc-500 underline">Sign out ({user?.email})</button>
          {user?.email && <div className="mt-2"><ChangePassword email={user.email} /></div>}
        </div>
      </main>
    </div>
  );
}
