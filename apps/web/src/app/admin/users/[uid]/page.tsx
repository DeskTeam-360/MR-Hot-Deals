"use client";

import { DateRange } from "@/components/DateRange";
import { ALL_TIME, inRange, type Range } from "@/lib/range";
import { orderBy, where, type Timestamp } from "firebase/firestore";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, ErrorText, Field, Input, PageTitle, Stat, Table, statusTone, useAction } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { date, money } from "@/lib/format";
import { useCollection } from "@/lib/hooks";
import type { AdminUser } from "@/lib/users";

type Sub = { storeId?: string; planName?: string | null; plan?: string | null; status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: number | null };
const subState = (s: Sub) => {
  if (s.status === "past_due") return "Payment failed";
  if (s.status !== "active" && s.status !== "trialing") return "Ended";
  return s.cancelAtPeriodEnd ? "Cancelled, ends soon" : "Active";
};

export default function UserDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const { user: me } = useAuth();
  const [u, setU] = useState<AdminUser | null>(null);
  const [memberships, setMemberships] = useState<Sub[]>([]);
  const [platform, setPlatform] = useState<Sub | null>(null);
  const [range, setRange] = useState<Range>(ALL_TIME);
  const [resetLink, setResetLink] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ displayName: string; email: string; phone: string } | null>(null);
  const { busy, error, run } = useAction();
  const load = useCallback(async () => {
    const r = await call<{ users: AdminUser[]; memberships?: Sub[]; platformMembership?: Sub | null }>("adminListUsers", { uid });
    setU(r.users[0]);
    setMemberships(r.memberships ?? []);
    setPlatform(r.platformMembership ?? null);
  }, [uid]);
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
          {merchant && (
            <Button variant="secondary" disabled={busy} onClick={() => {
              const to = u.role === "merchant_owner" ? "merchant_staff" : "merchant_owner";
              if (!confirm(to === "merchant_staff" ? "Change this store owner to staff? The store will have no owner until you pick one." : "Make this person the store owner? If the store already has an owner, that person becomes staff.")) return;
              run(async () => { await call("adminSetMerchantRole", { uid, role: to, replace: true }); await load(); });
            }}>{u.role === "merchant_owner" ? "Change to staff" : "Make store owner"}</Button>
          )}
          <Button variant="secondary" disabled={busy} onClick={() => setEditing({ displayName: u.displayName ?? "", email: u.email ?? "", phone: u.phone ?? "" })}>Edit details</Button>
          {u.email && (
            <Button variant="secondary" disabled={busy} onClick={() => {
              const email = confirm(`Also email the link to ${u.email}?\n\nOK = email it too · Cancel = only show the link here`);
              run(async () => { const r = await call<{ link: string }>("adminPasswordResetLink", { uid, email }); setResetLink(r.link); });
            }}>Reset password</Button>
          )}
          {!self && (
            <Button variant="danger" disabled={busy} onClick={() => {
              const reason = u.disabled ? "" : prompt("Reason for blocking this account?");
              if (reason === null) return;
              run(async () => { await call("adminSetUserBlocked", { uid, blocked: !u.disabled, reason }); await load(); });
            }}>{u.disabled ? "Unblock" : "Block user"}</Button>
          )}
          {!self && u.role !== "admin" && (
            <Button variant="danger" disabled={busy} onClick={() => confirm(u.trashed ? "Restore this account? They can sign in again." : "Move this account to trash? They can no longer sign in until you restore it. Nothing is erased.") &&
              run(async () => { await call("adminTrashUser", { uid, trashed: !u.trashed }); await load(); })}>
              {u.trashed ? "Restore" : "Move to trash"}
            </Button>
          )}
        </>}
      >
        {u.displayName ?? u.email ?? "User"} <Badge tone={u.role === "admin" ? "brand" : "neutral"}>{u.role}</Badge>{u.disabled && <Badge tone="red">blocked</Badge>}
      </PageTitle>
      <ErrorText>{error}</ErrorText>
      {editing && (
        <Card title="Edit details" actions={<Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>}>
          <form className="grid gap-4 md:grid-cols-3" onSubmit={(e) => {
            e.preventDefault();
            run(async () => { await call("adminUpdateUser", { uid, ...editing }); setEditing(null); await load(); });
          }}>
            <Field label="Name"><Input value={editing.displayName} onChange={(e) => setEditing({ ...editing, displayName: e.target.value })} /></Field>
            <Field label="Email" hint="They sign in with this email."><Input type="email" required value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></Field>
            <Field label="Phone (optional)" hint="International format, e.g. +17605551234"><Input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></Field>
            <div className="md:col-span-3"><Button disabled={busy}>{busy ? "Saving…" : "Save"}</Button></div>
          </form>
        </Card>
      )}
      {resetLink && (
        <p className="mb-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
          Set-password link (works once, expires in about an hour). Open it to set a new password, or send it to the person:{" "}
          <a className="break-all font-medium underline" href={resetLink} target="_blank" rel="noreferrer">{resetLink}</a>
        </p>
      )}
      <div className="mb-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Coupons in wallet" value={wallet.filter((w) => w.status === "active").length} />
        <Stat label="Redemptions" value={redemptions.length} />
        <Stat label="Total spent" value={money(orders.filter((o) => o.status === "paid").reduce((n, o) => n + o.amount, 0))} />
        <Stat label="Devices for push" value={u.deviceCount} />
      </div>
      <div className="mb-4"><DateRange value={range} onChange={setRange} /></div>
      <Card title="Memberships">
        <Table head={["Business", "Plan", "Status", "Paid until"]} empty={!memberships.length && !platform}>
          {[...(platform ? [platform] : []), ...memberships].map((s) => (
            <tr key={s.storeId ?? "platform"}>
              <td>{s.storeId ? <Link className="font-medium text-red-600" href={`/admin/stores/${s.storeId}`}>{stores.find((x) => x.id === s.storeId)?.name ?? s.storeId}</Link> : "Mr. Hot Deals"}</td>
              <td>{s.planName ?? s.plan ?? "\u2014"}</td>
              <td><Badge tone={subState(s) === "Active" ? "green" : "neutral"}>{subState(s)}</Badge></td>
              <td>{s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString("en-US", { dateStyle: "medium" }) : "\u2014"}</td>
            </tr>
          ))}
        </Table>
      </Card>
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
