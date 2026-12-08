"use client";

import { EmailAuthProvider, reauthenticateWithCredential, sendPasswordResetEmail, updatePassword, updateProfile } from "firebase/auth";
import { useState } from "react";
import { AvatarPicker } from "./AvatarPicker";
import { Button, Card, ErrorText, Field, Input, PageTitle, PasswordInput, useAction } from "./ui";
import { useAuth } from "@/lib/auth";
import { fb } from "@/lib/firebase";

const ROLE_LABEL: Record<string, string> = { admin: "Administrator", merchant_owner: "Store owner", merchant_staff: "Store staff" };

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": "Current password is incorrect.",
  "auth/wrong-password": "Current password is incorrect.",
  "auth/weak-password": "The new password is too weak.",
  "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
};
const friendly = (e: unknown) => {
  const code = (e as { code?: string }).code;
  return code && MESSAGES[code] ? new Error(MESSAGES[code]) : e;
};

/** The signed-in person's own account: name, password, reset link. */
export function AccountSettings() {
  const { user, role, actingAsAdmin } = useAuth();
  const [name, setName] = useState(user?.displayName ?? "");
  const [pw, setPw] = useState({ current: "", next: "", again: "" });
  const [saved, setSaved] = useState<"name" | "password" | "reset" | null>(null);
  const profile = useAction();
  const password = useAction();
  if (!user) return null;

  const saveName = () => profile.run(async () => {
    await updateProfile(user, { displayName: name.trim() });
    await user.getIdToken(true); // refreshes the sidebar
    setSaved("name");
  });

  const changePassword = () => password.run(async () => {
    setSaved(null);
    if (pw.next !== pw.again) throw new Error("The new passwords do not match.");
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, pw.current));
      await updatePassword(user, pw.next);
    } catch (e) {
      throw friendly(e);
    }
    setPw({ current: "", next: "", again: "" });
    setSaved("password");
  });

  const sendReset = () => password.run(async () => {
    await sendPasswordResetEmail(fb().auth, user.email!);
    setSaved("reset");
  });

  const field = (key: keyof typeof pw, label: string, autoComplete: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <PasswordInput required minLength={key === "current" ? undefined : 8} autoComplete={autoComplete}
        value={pw[key]} onChange={(e) => setPw({ ...pw, [key]: e.target.value })} />
    </Field>
  );

  return (
    <>
      <PageTitle description="Your own sign-in and profile.">Account</PageTitle>
      <div className="grid items-start gap-x-6 lg:grid-cols-2">
        <Card title="Profile">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
            <AvatarPicker user={user} />
            <Field label="Email" hint="Ask an administrator if your email needs to change."><Input value={user.email ?? ""} disabled /></Field>
            <Field label="Role"><Input value={ROLE_LABEL[actingAsAdmin ? "admin" : role ?? ""] ?? "User"} disabled /></Field>
            <Field label="Display name"><Input value={name} maxLength={80} onChange={(e) => { setName(e.target.value); setSaved(null); }} /></Field>
            <div className="flex items-center gap-3">
              <Button disabled={profile.busy}>{profile.busy ? "Saving…" : "Save profile"}</Button>
              {saved === "name" && <span className="text-sm text-emerald-700">Saved.</span>}
              <ErrorText>{profile.error}</ErrorText>
            </div>
          </form>
        </Card>
        <Card title="Change password">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); changePassword(); }}>
            {field("current", "Current password", "current-password")}
            {field("next", "New password", "new-password", "At least 8 characters.")}
            {field("again", "Repeat new password", "new-password")}
            <div className="flex flex-wrap items-center gap-3">
              <Button disabled={password.busy}>{password.busy ? "Please wait…" : "Update password"}</Button>
              <button type="button" disabled={password.busy} className="text-sm text-zinc-500 hover:text-brand-700" onClick={sendReset}>
                Email me a reset link instead
              </button>
            </div>
            {saved === "password" && <p className="text-sm text-emerald-700">Password updated.</p>}
            {saved === "reset" && <p className="text-sm text-emerald-700">Reset link sent to {user.email}.</p>}
            <ErrorText>{password.error}</ErrorText>
          </form>
        </Card>
      </div>
    </>
  );
}
