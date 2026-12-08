"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const styles = {
    primary: "bg-[#D7092B] text-white hover:bg-[#b30724]",
    ghost: "border border-neutral-300 bg-white hover:bg-neutral-100",
    danger: "bg-white border border-red-300 text-red-700 hover:bg-red-50",
  }[variant];
  return <button {...p} className={`rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${styles} ${className}`} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="text-xs text-neutral-500">{hint}</span>}
    </label>
  );
}

const inputCls = "w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm";
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${inputCls} ${p.className ?? ""}`} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={inputCls} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={inputCls} />;

export function Card({ title, actions, children }: { title?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-neutral-200 bg-white p-4 mb-4">
      {(title || actions) && (
        <div className="flex items-center justify-between mb-3 gap-2">
          {title && <h2 className="font-semibold">{title}</h2>}
          <div className="flex gap-2">{actions}</div>
        </div>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-4 gap-2">
      <h1 className="text-2xl font-bold">{children}</h1>
      <div className="flex gap-2">{actions}</div>
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "red" | "amber" }) {
  const t = { neutral: "bg-neutral-100 text-neutral-700", green: "bg-green-100 text-green-800", red: "bg-red-100 text-red-800", amber: "bg-amber-100 text-amber-800" }[tone];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${t}`}>{children}</span>;
}

export const statusTone = (s?: string) =>
  s === "published" || s === "approved" || s === "paid" ? "green"
  : s === "rejected" || s === "suspended" || s === "failed" ? "red"
  : s === "pendingReview" || s === "submitted" || s === "pending" ? "amber" : "neutral";

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-neutral-500 border-b">{head.map((h) => <th key={h} className="py-2 pr-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr>td]:py-2 [&>tr>td]:pr-3">{children}</tbody>
      </table>
      {empty && <p className="py-6 text-center text-neutral-500 text-sm">No data yet.</p>}
    </div>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  return children ? <p className="text-sm text-red-600">{children}</p> : null;
}

/** Wraps an async action with busy/error state. */
import { useState } from "react";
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
