"use client";

import { where } from "firebase/firestore";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, ErrorText, Input, PageTitle, Table, statusTone, useAction } from "@/components/ui";
import type { CouponDoc } from "@/components/CouponForm";
import { LocationsManager } from "@/components/LocationsManager";
import { Onboarding } from "@/components/Onboarding";
import { StoreForm, type StoreDoc } from "@/components/StoreForm";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { money } from "@/lib/format";
import { useCollection, useDoc } from "@/lib/hooks";

export default function StoreDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: store, loading } = useDoc<StoreDoc>(`${Col.stores}/${id}`);
  const { data: coupons } = useCollection<CouponDoc>(Col.coupons, [where("storeId", "==", id)], [id]);
  const { data: team } = useCollection<{ role: string; email?: string; displayName?: string }>(Col.merchantUsers, [where("storeId", "==", id)], [id]);
  const [email, setEmail] = useState("");
  const [invite, setInvite] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  if (loading) return <p>Loading…</p>;
  if (!store) return <p>Store not found.</p>;

  return (
    <>
      <PageTitle>{store.name} <span className="text-base font-normal text-zinc-500">· balance {money(store.balance)}</span></PageTitle>
      <Onboarding store={store} admin />
      <Card title="Profile"><StoreForm key={store.id} store={store} admin /></Card>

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

      <LocationsManager storeId={id} store={store} />

      <Card title={`Deals (${coupons.length})`} actions={<Link className="text-sm font-semibold text-brand-600 hover:text-brand-800" href={`/admin/coupons/new?storeId=${id}`}>+ New deal</Link>}>
        <Table head={["Title", "Status", "Price", "Used", ""]} empty={!coupons.length}>
          {coupons.map((c) => (
            <tr key={c.id}>
              <td>{c.title}</td>
              <td><Badge tone={statusTone(c.status)}>{c.status}</Badge> {c.hasPendingChanges && <Badge tone="amber">edit pending</Badge>}</td>
              <td>{c.price ? money(c.price) : "Free"}</td>
              <td>{c.usedCount ?? 0}{c.quota ? ` / ${c.quota}` : ""}</td>
              <td className="text-right"><Link className="font-medium text-brand-600 hover:text-brand-800" href={`/admin/coupons/${c.id}`}>Open</Link></td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
