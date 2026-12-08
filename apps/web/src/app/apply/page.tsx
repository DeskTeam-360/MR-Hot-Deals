"use client";

import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useState } from "react";
import { Button, ErrorText, Field, Input, Textarea, useAction } from "@/components/ui";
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
    <main className="min-h-screen flex items-center justify-center p-6 text-center">
      <div><h1 className="text-2xl font-bold mb-2">Thanks for applying!</h1><p>Our team will review your application and email you.</p></div>
    </main>
  );

  return (
    <main className="min-h-screen p-4 md:p-10 bg-neutral-50">
      <form className="max-w-2xl mx-auto bg-white border rounded-lg p-6 grid md:grid-cols-2 gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await addDoc(collection(fb().db, Col.merchantApplications), { ...f, status: "submitted", createdAt: serverTimestamp() });
            setDone(true);
          });
        }}>
        <div className="md:col-span-2">
          <div className="text-2xl font-black italic text-[#D7092B]">Mr. Hot Deals</div>
          <h1 className="text-xl font-bold">Become a partner</h1>
          <p className="text-sm text-neutral-600">List your deals and reach customers nearby.</p>
        </div>
        {fields.map(([k, label, req]) => (
          <Field key={k} label={label}>
            <Input type={k === "email" ? "email" : "text"} required={req} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </Field>
        ))}
        <div className="md:col-span-2">
          <Field label="Tell us about your business"><Textarea rows={4} value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        </div>
        <div className="md:col-span-2 flex items-center gap-3">
          <Button disabled={busy}>{busy ? "Submitting…" : "Submit application"}</Button>
          <ErrorText>{error}</ErrorText>
        </div>
      </form>
    </main>
  );
}
