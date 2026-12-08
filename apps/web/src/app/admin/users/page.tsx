"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, ErrorText, Input, PageTitle, Select, Table, useAction } from "@/components/ui";
import { downloadCsv } from "@/lib/csv";
import { call } from "@/lib/firebase";
import type { AdminUser } from "@/lib/users";

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const { busy, error, run } = useAction();

  const load = useCallback(async (pageToken?: string) => {
    const r = await call<{ users: AdminUser[]; nextPageToken: string | null }>("adminListUsers", { pageToken, pageSize: 100 });
    setUsers((prev) => (pageToken ? [...prev, ...r.users] : r.users));
    setNext(r.nextPageToken);
  }, []);
  useEffect(() => { run(() => load()); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const needle = q.toLowerCase();
  const rows = users.filter((u) =>
    (role === "all" || (role === "blocked" ? u.disabled : u.role === role)) &&
    [u.email, u.displayName, u.phone, u.uid].some((v) => v?.toLowerCase().includes(needle)));

  return (
    <>
      <PageTitle
        description="Everyone with an account: shoppers, merchants and admins."
        actions={<Button variant="secondary" onClick={() => downloadCsv("users.csv", ["Email", "Name", "Role", "Blocked", "Created", "Last sign-in"],
          rows.map((u) => [u.email, u.displayName, u.role, u.disabled ? "yes" : "no", u.createdAt, u.lastSignIn]))}>Export CSV</Button>}
      >Users</PageTitle>
      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          <Input className="max-w-sm" placeholder="Search email, name, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select style={{ width: "auto" }} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="all">All roles</option><option value="user">Shoppers</option><option value="admin">Admins</option>
            <option value="merchant_owner">Merchant owners</option><option value="merchant_staff">Merchant staff</option><option value="blocked">Blocked</option>
          </Select>
        </div>
        <ErrorText>{error}</ErrorText>
        <Table head={["User", "Role", "Status", "Joined", "Last sign-in", ""]} empty={!rows.length && !busy}>
          {rows.map((u) => (
            <tr key={u.uid}>
              <td>
                <div className="font-medium text-zinc-900">{u.displayName ?? u.email ?? u.phone ?? u.uid}</div>
                {u.displayName && <div className="text-xs text-zinc-500">{u.email}</div>}
              </td>
              <td><Badge tone={u.role === "admin" ? "brand" : "neutral"}>{u.role}</Badge></td>
              <td><Badge tone={u.disabled ? "red" : "green"}>{u.disabled ? "blocked" : "active"}</Badge></td>
              <td>{new Date(u.createdAt).toLocaleDateString()}</td>
              <td>{u.lastSignIn ? new Date(u.lastSignIn).toLocaleDateString() : "—"}</td>
              <td className="text-right"><Link className="font-medium text-brand-600 hover:text-brand-800" href={`/admin/users/${u.uid}`}>Open</Link></td>
            </tr>
          ))}
        </Table>
        {busy && <p className="py-3 text-sm text-zinc-500">Loading…</p>}
        {next && <div className="pt-3 text-center"><Button variant="secondary" disabled={busy} onClick={() => run(() => load(next))}>Load more</Button></div>}
        {next && q && <p className="mt-2 text-center text-xs text-zinc-500">Search covers loaded users only. Load more to search further.</p>}
      </Card>
    </>
  );
}
