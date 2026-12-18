import type { ReactNode } from "react";
import { Wordmark } from "@/components/ui";

// TODO: replace with the real support inbox before submitting to Google Play.
export const CONTACT_EMAIL = "support@mrhotdeals.com";

export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-10">
      <article className="mx-auto max-w-2xl space-y-4 text-[15px] leading-relaxed text-zinc-700 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-zinc-900 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_a]:text-brand-700 [&_a]:underline">
        <Wordmark className="text-2xl" />
        <h1 className="text-3xl font-bold text-zinc-900">{title}</h1>
        {updated && <p className="text-sm text-zinc-500">Last updated {updated}</p>}
        {children}
      </article>
    </main>
  );
}
