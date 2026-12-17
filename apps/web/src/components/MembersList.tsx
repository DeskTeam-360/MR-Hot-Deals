"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, PageTitle, Table } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { call } from "@/lib/firebase";

type Member = {
  id: string; userId: string | null; name: string; email: string | null; storeName: string; planName: string | null;
  status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: number | null;
};

/** Store memberships. Without a storeId (admin only) it lists every business. */
export function MembersList({ storeId, admin = false }: { storeId?: string | null; admin?: boolean }) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState("");
  const { role, actingAsAdmin } = useAuth();
  const canOpen = role === "admin" || actingAsAdmin === true;

  useEffect(() => {
    if (!admin && !storeId) return;
    call<{ members: Member[] }>("listStoreMembers", storeId ? { storeId } : {})
      .then((r) => setMembers(r.members))
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load the members."));
  }, [storeId, admin]);

  const state = (m: Member) => (m.status === "past_due" ? "Payment failed" : m.cancelAtPeriodEnd ? "Cancelled, ends soon" : "Active");
  const head = [...(admin ? ["Business"] : []), "Member", "Plan", "Status", "Paid until", ...(canOpen ? [""] : [])];

  return (
    <>
      <PageTitle description={members ? `${members.length} current member${members.length === 1 ? "" : "s"}` : "Loading\u2026"}>Members</PageTitle>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <Card>
        <Table head={head} empty={!!members && !members.length}>
          {(members ?? []).map((m) => (
            <tr key={m.id}>
              {admin && <td>{m.storeName}</td>}
              <td>{m.name}{m.email && <span className="block text-xs text-gray-500">{m.email}</span>}</td>
              <td>{m.planName ?? "\u2014"}</td>
              <td>{state(m)}</td>
              <td>{m.currentPeriodEnd ? new Date(m.currentPeriodEnd).toLocaleDateString("en-US", { dateStyle: "medium" }) : "\u2014"}</td>
              {canOpen && <td className="text-right">{m.userId && <Link className="text-sm font-medium text-red-600" href={`/admin/users/${m.userId}`}>Open user</Link>}</td>}
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
