import Link from "next/link";
import type { ReactNode } from "react";

export type NavItem = { href: string; label: string };

/** Sidebar layout shared by the admin and merchant areas. */
export function Panel({ title, nav, children }: { title: string; nav: NavItem[]; children: ReactNode }) {
  return (
    <div className="min-h-screen flex bg-neutral-50 text-neutral-900">
      <aside className="w-60 shrink-0 bg-[#D7092B] text-white p-5 hidden md:block">
        <div className="text-2xl font-black italic">Mr. Hot Deals</div>
        <div className="text-xs uppercase tracking-wide opacity-80 mb-6">{title}</div>
        <nav className="flex flex-col gap-1">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded px-3 py-2 hover:bg-white/15">
              {n.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}

export function Placeholder({ title, todo }: { title: string; todo: string[] }) {
  return (
    <section>
      <h1 className="text-2xl font-bold mb-4">{title}</h1>
      <ul className="list-disc pl-5 text-neutral-600 space-y-1">
        {todo.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </section>
  );
}
