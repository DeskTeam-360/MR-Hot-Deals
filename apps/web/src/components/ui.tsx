"use client";

import Link from "next/link";
import { Children, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white shadow-sm hover:bg-brand-700 focus-visible:outline-brand-600",
  secondary: "bg-white text-zinc-800 ring-1 ring-inset ring-zinc-300 shadow-sm hover:bg-zinc-50",
  ghost: "text-zinc-700 hover:bg-zinc-100",
  danger: "bg-white text-red-700 ring-1 ring-inset ring-red-200 hover:bg-red-50",
};
const btnBase =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";

export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  // "ghost" kept as an alias of the old outlined style used across pages.
  const v = variant === "ghost" ? "secondary" : variant;
  return <button {...p} className={`${btnBase} ${variants[v]} ${className}`} />;
}

export function LinkButton({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: Variant }) {
  return <Link href={href} className={`${btnBase} ${variants[variant]}`}>{children}</Link>;
}

export function Field({ label, hint, group, children }: { label: string; hint?: string; group?: boolean; children: ReactNode }) {
  // `group` renders a <div> for checkbox lists, since labels cannot be nested.
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block">
      <span className="text-sm font-medium text-zinc-800">{label}</span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </Tag>
  );
}

const inputCls =
  "block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm ring-1 ring-inset ring-zinc-300 " +
  "placeholder:text-zinc-400 focus:ring-2 focus:ring-inset focus:ring-brand-500 focus:outline-none disabled:bg-zinc-50";
export const Input = ({ className = "", ...p }: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${inputCls} ${className}`} />;
/** Password field with an eye button to show or hide what was typed. */
export function PasswordInput({ className = "", ...p }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...p} type={show ? "text" : "password"} className={`pr-10 ${className}`} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-zinc-400 hover:text-zinc-700">
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
          {show && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </div>
  );
}
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={inputCls} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${inputCls} pr-8`} />;

export function Card({ title, description, actions, children, flush }: {
  title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; flush?: boolean;
}) {
  return (
    <section className="mb-6 rounded-xl bg-white shadow-sm ring-1 ring-zinc-200/80">
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
          <div>
            {title && <h2 className="text-base font-semibold text-zinc-900">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-zinc-500">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function PageTitle({ children, actions, description }: { children: ReactNode; actions?: ReactNode; description?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight text-zinc-900">{children}</h1>
        {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, href, accent }: { label: string; value: ReactNode; href?: string; accent?: boolean }) {
  const body = (
    <div className={`h-full rounded-xl bg-white p-5 shadow-sm ring-1 ring-zinc-200/80 transition ${href ? "hover:ring-brand-300 hover:shadow" : ""}`}>
      <div className="text-sm font-medium text-zinc-500">{label}</div>
      <div className={`mt-2 text-3xl font-bold tracking-tight ${accent ? "text-brand-600" : "text-zinc-900"}`}>{value}</div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

type Tone = "neutral" | "green" | "red" | "amber" | "brand";
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  const t: Record<Tone, string> = {
    neutral: "bg-zinc-100 text-zinc-700 ring-zinc-500/10",
    green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    red: "bg-red-50 text-red-700 ring-red-600/20",
    amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
    brand: "bg-brand-50 text-brand-700 ring-brand-600/20",
  };
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${t[tone]}`}>{children}</span>;
}

export const statusTone = (s?: string): Tone =>
  s === "published" || s === "approved" || s === "paid" ? "green"
  : s === "rejected" || s === "suspended" || s === "failed" ? "red"
  : s === "paused" || s === "pendingReview" || s === "submitted" || s === "pending" ? "amber" : "neutral";

/** Long tables page themselves; pass pageSize={0} to always show every row (e.g. for printing). */
export function Table({ head, children, empty, pageSize = 20 }: { head: string[]; children: ReactNode; empty?: boolean; pageSize?: number }) {
  const [wanted, setWanted] = useState(0);
  const rows = Children.toArray(children);
  const pages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  const page = Math.min(wanted, pages - 1); // filtering can leave fewer pages
  const visible = pageSize ? rows.slice(page * pageSize, (page + 1) * pageSize) : rows;
  const step = "rounded-lg px-3 py-1.5 font-semibold ring-1 ring-inset ring-zinc-300 hover:bg-zinc-50 disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-y border-zinc-100 bg-zinc-50/70">
            {head.map((h, i) => (
              <th key={`${h}-${i}`} className="px-5 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 [&>tr:hover]:bg-zinc-50/60 [&>tr>td]:px-5 [&>tr>td]:py-3 [&>tr>td]:align-middle text-zinc-700">
          {visible}
        </tbody>
      </table>
      {empty && <p className="px-5 py-10 text-center text-sm text-zinc-500">Nothing here yet.</p>}
      {pages > 1 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 px-5 pt-3 text-sm text-zinc-500">
          <span>{page * pageSize + 1}–{page * pageSize + visible.length} of {rows.length}</span>
          <span className="flex items-center gap-2">
            <button type="button" className={step} disabled={page === 0} onClick={() => setWanted(page - 1)}>Previous</button>
            <span>Page {page + 1} of {pages}</span>
            <button type="button" className={step} disabled={page === pages - 1} onClick={() => setWanted(page + 1)}>Next</button>
          </span>
        </nav>
      )}
    </div>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  return children ? <p className="text-sm text-red-600">{children}</p> : null;
}

export function Notice({ tone = "amber", children }: { tone?: "amber" | "red" | "green"; children: ReactNode }) {
  const t = { amber: "bg-amber-50 text-amber-900 ring-amber-200", red: "bg-red-50 text-red-900 ring-red-200", green: "bg-emerald-50 text-emerald-900 ring-emerald-200" }[tone];
  return <div className={`rounded-lg px-3 py-2 text-sm ring-1 ring-inset ${t}`}>{children}</div>;
}

export function Wordmark({ className = "" }: { className?: string }) {
  // Height follows the surrounding font size, so callers size it like text.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo_red.png" alt="Mr. Hot Deals" width={800} height={516} className={`inline-block h-[2.6em] w-auto ${className}`} />;
}

/** Wraps an async action with busy/error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await fn(); return true; }
    catch (e) { setError((e as Error).message); return false; }
    finally { setBusy(false); }
  };
  return { busy, error, run, setError };
}
