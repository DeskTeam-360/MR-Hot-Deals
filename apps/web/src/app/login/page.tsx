"use client";

import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ErrorText, Field, Input, PasswordInput, Wordmark, useAction } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { fb } from "@/lib/firebase";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [info, setInfo] = useState<string | null>(null);
  const { busy, error, run, setError } = useAction();
  const { user, role, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading || !user) return;
    if (role === "admin") router.replace("/admin");
    else if (role === "merchant_owner" || role === "merchant_staff") router.replace("/merchant");
    else setError("This account has no access to the portal.");
  }, [user, role, loading, router, setError]);

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-brand-50 via-zinc-50 to-zinc-50">
      <form
        className="w-full max-w-sm space-y-5 rounded-2xl bg-white p-8 shadow-xl shadow-zinc-200/60 ring-1 ring-zinc-200"
        onSubmit={(e) => { e.preventDefault(); run(() => signInWithEmailAndPassword(fb().auth, email, password)); }}
      >
        <div className="text-center">
          <Wordmark className="text-3xl" />
          <h1 className="mt-2 text-sm text-zinc-500">Sign in to the partner &amp; admin portal</h1>
        </div>
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <ErrorText>{error}</ErrorText>
        {info && <p className="text-sm text-emerald-700">{info}</p>}
        <Button disabled={busy} className="w-full">{busy ? "Signing in…" : "Sign in"}</Button>
        <button type="button" className="block w-full text-center text-sm text-zinc-500 hover:text-brand-700"
          onClick={() => run(async () => { if (!email) throw new Error("Enter your email first."); await sendPasswordResetEmail(fb().auth, email); setInfo("Reset link sent if the account exists."); })}>
          Forgot password / set password
        </button>
      </form>
    </main>
  );
}
