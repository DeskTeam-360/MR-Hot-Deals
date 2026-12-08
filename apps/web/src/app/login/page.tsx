"use client";

import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ErrorText, Field, Input, useAction } from "@/components/ui";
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
    <main className="min-h-screen flex items-center justify-center p-4 bg-neutral-50">
      <form
        className="w-full max-w-sm space-y-4 rounded-lg border bg-white p-6"
        onSubmit={(e) => { e.preventDefault(); run(() => signInWithEmailAndPassword(fb().auth, email, password)); }}
      >
        <div className="text-2xl font-black italic text-[#D7092B]">Mr. Hot Deals</div>
        <h1 className="font-semibold">Sign in to the portal</h1>
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <ErrorText>{error}</ErrorText>
        {info && <p className="text-sm text-green-700">{info}</p>}
        <Button disabled={busy} className="w-full">{busy ? "Signing in…" : "Sign in"}</Button>
        <button type="button" className="text-xs underline text-neutral-600"
          onClick={() => run(async () => { await sendPasswordResetEmail(fb().auth, email); setInfo("Reset link sent if the account exists."); })}>
          Forgot password / set password
        </button>
      </form>
    </main>
  );
}
