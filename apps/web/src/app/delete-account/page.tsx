"use client";

import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import Link from "next/link";
import { useState } from "react";
import { Button, ErrorText, Field, Input, PasswordInput, useAction } from "@/components/ui";
import { CONTACT_EMAIL, LegalPage } from "@/components/legal";
import { call, fb } from "@/lib/firebase";

export default function DeleteAccountPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction();

  const remove = () => run(async () => {
    if (!confirm("Delete your Mr. Hot Deals account for good? This cannot be undone.")) return;
    const { auth } = fb();
    await signInWithEmailAndPassword(auth, email, password);
    try {
      await call("deleteAccount", {});
      setDone(true);
    } finally {
      await signOut(auth).catch(() => {});
    }
  });

  return (
    <LegalPage title="Delete your account">
      <p>
        You can delete your Mr. Hot Deals account in the app under <b>Profile → Delete account</b>, or here by signing in below.
      </p>

      <h2>What happens</h2>
      <ul>
        <li>Your account, profile and sign‑in are deleted right away.</li>
        <li>Unused deals in your wallet, your reviews, saved places and viewing history are deleted.</li>
        <li>Any active membership is cancelled so you are not charged again.</li>
        <li>Records of deals you already used may be kept, without your profile, where accounting or tax law requires it.</li>
      </ul>
      <p>Unused deals are lost when you delete your account and cannot be refunded afterwards.</p>

      {done ? (
        <p className="rounded-lg bg-emerald-50 p-4 text-emerald-800">Your account has been deleted.</p>
      ) : (
        <form className="not-prose mt-6 space-y-4 rounded-2xl bg-white p-6 ring-1 ring-zinc-200"
          onSubmit={(e) => { e.preventDefault(); remove(); }}>
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Password"><PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <ErrorText>{error}</ErrorText>
          <Button disabled={busy} className="w-full bg-red-600 hover:bg-red-700">{busy ? "Deleting…" : "Delete my account"}</Button>
        </form>
      )}

      <p>
        Forgot your password? Use “Forgot password” in the app, or email{" "}
        <a href={`mailto:${CONTACT_EMAIL}?subject=Delete my account`}>{CONTACT_EMAIL}</a> from the email on your account and we
        will delete it within 30 days. See also our <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </LegalPage>
  );
}
