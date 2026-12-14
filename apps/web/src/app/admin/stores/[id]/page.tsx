"use client";

import { where } from "firebase/firestore";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, ErrorText, Input, PageTitle, Table, statusTone, useAction } from "@/components/ui";
import type { CouponDoc } from "@/components/CouponForm";
import { Reports } from "@/components/Reports";
import { LocationsManager } from "@/components/LocationsManager";
import { Onboarding } from "@/components/Onboarding";
import { StoreActions } from "@/components/StoreActions";
import { StorePageEditor } from "@/components/StorePageEditor";
import { PlansToggle } from "@/components/StorePlans";
import { StoreForm, type StoreDoc } from "@/components/StoreForm";
import { setActingStore } from "@/lib/acting";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { PriceCell, SoldCell, useSales } from "@/lib/deals";
import { money } from "@/lib/format";
import { isDeleted } from "@/lib/stores";
import { useCollection, useDoc } from "@/lib/hooks";

export default function StoreDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: store, loading } = useDoc<StoreDoc>(`${Col.stores}/${id}`);
  const { data: coupons } = useCollection<CouponDoc>(Col.coupons, [where("storeId", "==", id)], [id]);
  const { data: team } = useCollection<{ role: string; email?: string; displayName?: string }>(Col.merchantUsers, [where("storeId", "==", id)], [id]);
  const { sold, redeemed } = useSales(id);
  const [email, setEmail] = useState("");
  const [invite, setInvite] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const [tab, setTab] = useState<"manage" | "reports" | "page">("manage");

  if (loading) return <p>Loading…</p>;
  if (!store || isDeleted(store)) return <p>Store not found.</p>;

  return (
    <>
      <PageTitle actions={<Button variant="secondary" onClick={() => { setActingStore(id); router.push("/merchant"); }}>Open merchant portal</Button>}>{store.name} <span className="text-base font-normal text-zinc-500">· balance {money(store.balance)}</span></PageTitle>
      <div className="mb-6 flex gap-1 border-b border-zinc-200">
        {([["manage", "Store"], ["reports", "Reports"], ["page", "Page content"]] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === key ? "border-brand-600 text-brand-700" : "border-transparent text-zinc-500 hover:text-zinc-800"}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === "reports" && <Reports storeId={id} embedded />}
      {tab === "page" && <StorePageEditor storeId={id} />}
      {tab === "manage" && <>
      <Onboarding store={store} admin />
      <Card title="Profile"><StoreForm key={`${store.id}-${store.status}`} store={store} admin /></Card>

      <Card title="Owner & team">
        <Table head={["Name / email", "Role"]} empty={!team.length}>
          {team.map((m) => <tr key={m.id}><td>{m.displayName ?? m.email ?? m.id}</td><td>{m.role}</td></tr>)}
        </Table>
        {!store.ownerUid && (
          <form className="flex flex-wrap gap-2 mt-3" onSubmit={(e) => {
            e.preventDefault();
            run(async () => setInvite((await call<{ inviteLink: string }>("createOwner", { storeId: id, email })).inviteLink));
          }}>
            <Input className="max-w-xs" type="email" required placeholder="Owner email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button disabled={busy}>Create owner account</Button>
          </form>
        )}
        {invite && <p className="text-sm mt-2 break-all">Send this set-password link to the owner: <a className="font-medium text-brand-600 hover:text-brand-800" href={invite}>{invite}</a></p>}
        <ErrorText>{error}</ErrorText>
      </Card>

      <PlansToggle storeId={id} />

      <LocationsManager storeId={id} store={store} />


      <Card title={`Deals (${coupons.length})`} actions={<Link className="text-sm font-semibold text-brand-600 hover:text-brand-800" href={`/admin/coupons/new?storeId=${id}`}>+ New deal</Link>}>
        <Table head={["Title", "Status", "Price", "Sold", "Redeemed", ""]} empty={!coupons.length}>
          {coupons.map((c) => (
            <tr key={c.id}>
              <td>{c.title}</td>
              <td><Badge tone={statusTone(c.status)}>{c.status}</Badge> {c.hasPendingChanges && <Badge tone="amber">edit pending</Badge>}</td>
              <td><PriceCell price={c.price} faceValue={c.faceValue} /></td>
              <td><SoldCell sold={sold[c.id] ?? 0} quota={c.quota} /></td>
              <td>{redeemed[c.id] ?? c.usedCount ?? 0}</td>
              <td className="text-right"><Link className="font-medium text-brand-600 hover:text-brand-800" href={`/admin/coupons/${c.id}`}>Open</Link></td>
            </tr>
          ))}
        </Table>
      </Card>
      <StoreActions store={store} />
      </>}
    </>
  );
}
