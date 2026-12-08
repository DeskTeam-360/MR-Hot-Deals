"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, ErrorText, Input, PageTitle, Table, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { downloadCsv } from "@/lib/csv";
import { call } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { AdminUser } from "@/lib/users";

type Group = "shoppers" | "merchants" | "admins" | "blocked";
const GROUPS: { key: Group; label: string; match: (u: AdminUser) => boolean }[] = [
  { key: "shoppers", label: "Shoppers", match: (u) => u.role !== "admin" && !u.role.startsWith("merchant") },
  { key: "merchants", label: "Merchants", match: (u) => u.role.startsWith("merchant") },
  { key: "admins", label: "Admins", match: (u) => u.role === "admin" },
  { key: "blocked", label: "Blocked", match: (u) => u.disabled },
];

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<Group>("shoppers");
  const { data: stores } = useCollection<{ name: string }>(Col.stores);
  const { busy, error, run } = useAction();

  const load = useCallback(async (pageToken?: string) => {
    const r = await call<{ users: AdminUser[]; nextPageToken: string | null }>("adminListUsers", { pageToken, pageSize: 100 });
    setUsers((prev) => (pageToken ? [...prev, ...r.users] : r.users));
    setNext(r.nextPageToken);
  }, []);
  useEffect(() => { run(() => load()); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const storeName = (id: string | null) => stores.find((s) => s.id === id)?.name ?? "Unknown store";
  const needle = q.toLowerCase();
  const found = users.filter((u) =>
    [u.email, u.displayName, u.phone, u.uid, u.storeId ? storeName(u.storeId) : null].some((v) => v?.toLowerCase().includes(needle)));
  const rows = found.filter(GROUPS.find((g) => g.key === group)!.match);

  // Merchants are further grouped per store, owner first.
  const byStore = [...new Set(rows.map((u) => u.storeId))]
    .map((id) => ({ id, name: storeName(id), members: rows.filter((u) => u.storeId === id).sort((a, b) => a.role.localeCompare(b.role)) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const table = (list: AdminUser[]) => (
    <Table head={["User", "Role", "Status", "Joined", "Last sign-in", ""]} empty={!list.length && !busy}>
      {list.map((u) => (
        <tr key={u.uid}>
          <td>
            <div className="font-medium text-zinc-900">{u.displayName ?? u.email ?? u.phone ?? u.uid}</div>
            {u.displayName && <div className="text-xs text-zinc-500">{u.email}</div>}
          </td>
          <td><Badge tone={u.role === "admin" ? "brand" : "neutral"}>{u.role.replace("merchant_", "")}</Badge></td>
          <td><Badge tone={u.disabled ? "red" : "green"}>{u.disabled ? "blocked" : "active"}</Badge></td>
          <td>{new Date(u.createdAt).toLocaleDateString()}</td>
          <td>{u.lastSignIn ? new Date(u.lastSignIn).toLocaleDateString() : "—"}</td>
          <td className="text-right"><Link className="font-medium text-brand-600 hover:text-brand-800" href={`/admin/users/${u.uid}`}>Open</Link></td>
        </tr>
      ))}
    </Table>
  );

  return (
    <>
      <PageTitle
        description="Everyone with an account, grouped by type."
        actions={<Button variant="secondary" onClick={() => downloadCsv(`users-${group}.csv`, ["Email", "Name", "Role", "Store", "Blocked", "Created", "Last sign-in"],
          rows.map((u) => [u.email, u.displayName, u.role, u.storeId ? storeName(u.storeId) : "", u.disabled ? "yes" : "no", u.createdAt, u.lastSignIn]))}>Export CSV</Button>}
      >Users</PageTitle>

      <div className="mb-4 flex flex-wrap gap-1 border-b border-zinc-200">
        {GROUPS.map((g) => (
          <button key={g.key} onClick={() => setGroup(g.key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${group === g.key ? "border-brand-600 text-brand-700" : "border-transparent text-zinc-500 hover:text-zinc-800"}`}>
            {g.label} <span className="ml-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">{found.filter(g.match).length}{next ? "+" : ""}</span>
          </button>
        ))}
      </div>
      <Input className="mb-4 max-w-sm" placeholder="Search email, name, phone, store…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ErrorText>{error}</ErrorText>
      {busy && <p className="py-3 text-sm text-zinc-500">Loading…</p>}

      {group === "merchants" && byStore.length > 0
        ? byStore.map((s) => (
            <Card key={s.id ?? "none"} title={s.name} description={`${s.members.length} account(s)`}
              actions={s.id && <Link className="text-sm font-semibold text-brand-600 hover:text-brand-800" href={`/admin/stores/${s.id}`}>Open store</Link>}>
              {table(s.members)}
            </Card>
          ))
        : <Card>{table(rows)}</Card>}

      {next && <div className="pt-1 text-center"><Button variant="secondary" disabled={busy} onClick={() => run(() => load(next))}>Load more</Button></div>}
      {next && <p className="mt-2 text-center text-xs text-zinc-500">Counts and search cover loaded users only.</p>}
    </>
  );
}
