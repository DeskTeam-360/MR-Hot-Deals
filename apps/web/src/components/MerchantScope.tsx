"use client";

import { orderBy } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Panel, type NavItem } from "./Panel";
import { Button, Card, PageTitle, Select } from "./ui";
import { AuthOverride, useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { getActingStore, setActingStore } from "@/lib/acting";
import { isDeleted, notDeleted } from "@/lib/stores";
import { useCollection, useDoc } from "@/lib/hooks";

/**
 * Merchant portal shell. Merchants see their own store. Admins pick a store and
 * work in it with owner-level screens; changes are still made (and audited) as
 * the admin's own account, so nothing is impersonated on the server.
 */
export function MerchantScope({ nav, children }: { nav: NavItem[]; children: ReactNode }) {
  const auth = useAuth();
  if (auth.role !== "admin") return <OwnStore nav={nav}>{children}</OwnStore>;
  return <AdminAsMerchant nav={nav}>{children}</AdminAsMerchant>;
}

function OwnStore({ nav, children }: { nav: NavItem[]; children: ReactNode }) {
  const { storeId } = useAuth();
  const { data: store } = useDoc<{ status?: string }>(storeId ? `${Col.stores}/${storeId}` : null);
  return (
    <Panel title="Merchant Portal" nav={nav}>
      {isDeleted(store) ? <p className="text-zinc-600">This store has been removed. Please contact Mr. Hot Deals.</p> : children}
    </Panel>
  );
}

function AdminAsMerchant({ nav, children }: { nav: NavItem[]; children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const [storeId, setStoreId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const { data: stores } = useCollection<{ name: string }>(Col.stores, [orderBy("name")]);
  useEffect(() => { setStoreId(getActingStore()); setReady(true); }, []);

  const choose = (id: string) => { setActingStore(id); setStoreId(id || null); };
  const exit = () => { setActingStore(""); router.push("/admin"); };
  const picker = (
    <Select value={storeId ?? ""} onChange={(e) => choose(e.target.value)} style={{ width: "auto" }} aria-label="Store">
      <option value="">— choose a store —</option>
      {notDeleted(stores).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </Select>
  );

  if (!ready) return null;
  if (!storeId) {
    return (
      <main className="mx-auto max-w-lg p-8">
        <PageTitle description="Choose which store to manage.">Switch to merchant</PageTitle>
        <Card><div className="flex flex-wrap items-center gap-3">{picker}<Button variant="secondary" onClick={exit}>Back to admin</Button></div></Card>
      </main>
    );
  }
  return (
    <AuthOverride value={{ ...auth, role: "merchant_owner", storeId, actingAsAdmin: true }}>
      <Panel title="Merchant Portal" nav={nav.filter((n) => n.href !== "/merchant/scan")}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200 print:hidden">
          <span className="text-sm font-medium text-amber-900">Admin view: you are managing this store as its owner.</span>
          <div className="flex flex-wrap items-center gap-2">{picker}<Button variant="secondary" onClick={exit}>Back to admin</Button></div>
        </div>
        {/* key: remount pages when the store changes so no stale form state leaks across stores */}
        <div key={storeId}>{children}</div>
      </Panel>
    </AuthOverride>
  );
}
