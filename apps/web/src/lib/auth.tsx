"use client";

import { onIdTokenChanged, signOut, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { call, fb } from "./firebase";
import type { Role } from "./collections";

type AuthState = { user: User | null; role: Role | null; storeId: string | null; loading: boolean; actingAsAdmin?: boolean };
const Ctx = createContext<AuthState>({ user: null, role: null, storeId: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, role: null, storeId: null, loading: true });
  useEffect(
    () =>
      onIdTokenChanged(fb().auth, async (user) => {
        if (!user) return setState({ user: null, role: null, storeId: null, loading: false });
        const { claims } = await user.getIdTokenResult();
        // Counted once a day on the server, for the activity figures.
        if (claims.role !== "admin") call("trackVisit").catch(() => undefined);
        setState({
          user,
          role: (claims.role as Role) ?? "user",
          storeId: (claims.storeId as string) ?? null,
          loading: false,
        });
      }),
    [],
  );
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
/** Overrides what `useAuth` returns below it (admin working inside the merchant portal). */
export const AuthOverride = Ctx.Provider;
export const logout = () => signOut(fb().auth);

/** Renders children only for the given roles; otherwise redirects to /login. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, role, loading } = useAuth();
  const router = useRouter();
  const allowed = !!user && !!role && roles.includes(role);
  useEffect(() => {
    if (!loading && !allowed) router.replace("/login");
  }, [loading, allowed, router]);
  if (loading || !allowed) return <div className="p-8 text-neutral-500">Loading…</div>;
  return <>{children}</>;
}
