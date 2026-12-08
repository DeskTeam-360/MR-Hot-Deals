"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, inRange, type Range } from "@/lib/range";
import { orderBy, where, type Timestamp } from "firebase/firestore";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, ErrorText, PageTitle, Stat, Table, statusTone, useAction } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { date, money } from "@/lib/format";
import { useCollection } from "@/lib/hooks";
import type { AdminUser } from "@/lib/users";

export default function UserDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const { user: me } = useAuth();
  const [u, setU] = useState<AdminUser | null>(null);
  const [range, setRange] = useState<Range>(ALL_TIME);
  const { busy, error, run } = useAction();
  const load = useCallback(async () => setU((await call<{ users: AdminUser[] }>("adminListUsers", { uid })).users[0]), [uid]);
  useEffect(() => { run(load); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: allWallet } = useCollection<{ couponId: string; status: string; acquiredAt?: Timestamp; redeemedAt?: Timestamp }>(Col.userCoupons, [where("userId", "==", uid), orderBy("acquiredAt", "desc")], [uid]);
  const { data: allOrders } = useCollection<{ couponId: string; amount: number; status: string; createdAt?: Timestamp }>(Col.orders, [where("userId", "==", uid), orderBy("createdAt", "desc")], [uid]);
  const { data: allRedemptions } = useCollection<{ couponId: string; storeId: string; redeemedAt?: Timestamp }>(Col.redemptions, [where("userId", "==", uid), orderBy("redeemedAt", "desc")], [uid]);
  const wallet = allWallet.filter((w) => inRange(w.acquiredAt, range));
  const orders = allOrders.filter((o) => inRange(o.createdAt, range));
  const redemptions = allRedemptions.filter((r) => inRange(r.redeemedAt, range));
  const { data: coupons } = useCollection<{ title: string }>(Col.coupons);
  const { data: stores } = useCollection<{ name: string }>(Col.stores);
  const title = (id: string) => coupons.find((c) => c.id === id)?.title ?? id;

  if (!u) return <><p className="text-zinc-500">Loading…</p><ErrorText>{error}</ErrorText></>;
  const self = me?.uid === u.uid;
  const merchant = u.role.startsWith("merchant");

  return (
    <>
      <PageTitle
        description={`${u.email ?? u.phone ?? u.uid} · joined ${new Date(u.createdAt).toLocaleDateString()} · ${u.providers.join(", ") || "no provider"}`}
        actions={<>
          {!merchant && !self && (
            <Button variant="secondary" disabled={busy} onClick={() => confirm(u.role === "admin" ? "Remove admin access?" : `Make ${u.email} an admin? They get full access.`) &&
              run(async () => { await call("adminSetAdmin", { uid, admin: u.role !== "admin" }); await load(); })}>
              {u.role === "admin" ? "Remove admin" : "Make admin"}
            </Button>
          )}
          {!self && (
            <Button variant="danger" disabled={busy} onClick={() => {
              const reason = u.disabled ? "" : prompt("Reason for blocking this account?");
              if (reason === null) return;
              run(async () => { await call("adminSetUserBlocked", { uid, blocked: !u.disabled, reason }); await load(); });
            }}>{u.disabled ? "Unblock" : "Block user"}</Button>
          )}
        </>}
      >
        {u.displayName ?? u.email ?? "User"} <Badge tone={u.role === "admin" ? "brand" : "neutral"}>{u.role}</Badge>{u.disabled && <Badge tone="red">blocked</Badge>}
      </PageTitle>
      <ErrorText>{error}</ErrorText>
      <div className="mb-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Coupons in wallet" value={wallet.filter((w) => w.status === "active").length} />
        <Stat label="Redemptions" value={redemptions.length} />
        <Stat label="Total spent" value={money(orders.filter((o) => o.status === "paid").reduce((n, o) => n + o.amount, 0))} />
        <Stat label="Devices for push" value={u.deviceCount} />
      </div>
      <div className="mb-4"><DateRange value={range} onChange={setRange} /></div>
      <Card title="Wallet">
        <Table head={["Deal", "Status", "Acquired", "Last redeemed"]} empty={!wallet.length}>
          {wallet.map((w) => <tr key={w.id}><td>{title(w.couponId)}</td><td><Badge tone={w.status === "active" ? "green" : "neutral"}>{w.status}</Badge></td><td>{date(w.acquiredAt)}</td><td>{date(w.redeemedAt)}</td></tr>)}
        </Table>
      </Card>
      <Card title="Orders">
        <Table head={["Date", "Deal", "Amount", "Status"]} empty={!orders.length}>
          {orders.map((o) => <tr key={o.id}><td>{date(o.createdAt)}</td><td>{title(o.couponId)}</td><td>{money(o.amount)}</td><td><Badge tone={statusTone(o.status)}>{o.status}</Badge></td></tr>)}
        </Table>
      </Card>
      <Card title="Redemptions">
        <Table head={["Date", "Deal", "Store"]} empty={!redemptions.length}>
          {redemptions.map((r) => <tr key={r.id}><td>{date(r.redeemedAt)}</td><td>{title(r.couponId)}</td><td>{stores.find((s) => s.id === r.storeId)?.name ?? r.storeId}</td></tr>)}
        </Table>
      </Card>
    </>
  );
}
