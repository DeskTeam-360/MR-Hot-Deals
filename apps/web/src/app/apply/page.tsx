"use client";

import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useState } from "react";
import { Button, ErrorText, Field, Input, Textarea, Wordmark, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";

const fields = [
  ["businessName", "Business name", true], ["contactName", "Contact name", true],
  ["email", "Email", true], ["phone", "Phone", true], ["website", "Website / Instagram", false],
  ["address", "Street address", true], ["city", "City", true], ["state", "State", true], ["zip", "ZIP", true],
] as const;

export default function ApplyPage() {
  const [f, setF] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction();

  if (done) return (
    <main className="min-h-screen flex items-center justify-center p-6 text-center bg-gradient-to-b from-brand-50 to-zinc-50">
      <div className="max-w-md rounded-2xl bg-white p-10 shadow-xl shadow-zinc-200/60 ring-1 ring-zinc-200">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-2xl text-emerald-600">✓</div>
        <h1 className="mt-4 text-2xl font-bold">Thanks for applying!</h1>
        <p className="mt-2 text-zinc-600">Our team will review your application and email you.</p>
      </div>
    </main>
  );

  return (
    <main className="min-h-screen p-4 md:p-12 bg-gradient-to-b from-brand-50 via-zinc-50 to-zinc-50">
      <form className="max-w-2xl mx-auto rounded-2xl bg-white p-6 md:p-10 shadow-xl shadow-zinc-200/60 ring-1 ring-zinc-200 grid md:grid-cols-2 gap-x-6 gap-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await addDoc(collection(fb().db, Col.merchantApplications), { ...f, status: "submitted", createdAt: serverTimestamp() });
            setDone(true);
          });
        }}>
        <div className="md:col-span-2">
          <Wordmark className="text-2xl" />
          <h1 className="mt-3 text-2xl font-bold tracking-tight">Become a partner</h1>
          <p className="mt-1 text-sm text-zinc-500">List your deals and reach customers nearby. We review every application within a few days.</p>
        </div>
        {fields.map(([k, label, req]) => (
          <Field key={k} label={label}>
            <Input type={k === "email" ? "email" : k === "phone" ? "tel" : "text"} required={req} maxLength={200} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </Field>
        ))}
        <div className="md:col-span-2">
          <Field label="Tell us about your business"><Textarea rows={4} maxLength={2000} value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        </div>
        <div className="md:col-span-2 flex items-center gap-3">
          <Button disabled={busy}>{busy ? "Submitting…" : "Submit application"}</Button>
          <ErrorText>{error}</ErrorText>
        </div>
      </form>
    </main>
  );
}
