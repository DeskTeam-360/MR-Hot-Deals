"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, ErrorText, PageTitle, Table, useAction } from "@/components/ui";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { date } from "@/lib/format";
import { useCollection } from "@/lib/hooks";
import { isDeleted } from "@/lib/stores";
import { deleteForever, restoreFromTrash, restoreStore, type Trashed } from "@/lib/trash";
import type { AdminUser } from "@/lib/users";

const TABS = ["Stores", "Users", "Deals", "Locations", "Areas", "Categories"] as const;
const KIND: Record<string, string> = { Deals: "deal", Locations: "location", Areas: "area", Categories: "category" };

export default function TrashPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Stores");
  const { data: stores } = useCollection<{ name: string; deletedAt?: Trashed["deletedAt"] }>(Col.stores);
  const { data: items } = useCollection<Trashed>("trash");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const { busy, error, run } = useAction();
  const loadUsers = useCallback(async () => {
    setUsers((await call<{ users: AdminUser[] }>("adminListUsers", { trashed: true })).users);
  }, []);
  useEffect(() => { run(loadUsers); }, [loadUsers]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = tab === "Stores"
    ? stores.filter(isDeleted).map((s) => ({ id: s.id, label: s.name, when: s.deletedAt ? date(s.deletedAt) : "", restore: () => restoreStore(s.id) }))
    : tab === "Users"
      ? users.map((u) => ({ id: u.uid, label: u.displayName ?? u.email ?? u.uid, when: "", restore: async () => { await call("adminTrashUser", { uid: u.uid, trashed: false }); await loadUsers(); } }))
      : items.filter((t) => t.kind === KIND[tab]).map((t) => ({ id: t.id, label: t.label, when: t.deletedAt ? date(t.deletedAt) : "", restore: () => restoreFromTrash(t.id), erase: () => deleteForever(t.id) }));

  return (
    <>
      <PageTitle description="Deleted items stay here until you restore them. A restored store comes back unpublished.">Trash</PageTitle>
      <div className="mb-4 flex flex-wrap gap-1 border-b border-zinc-200">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-zinc-500 hover:text-zinc-800"}`}>
            {t}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      <Card>
        <Table head={["Name", "Deleted", ""]} empty={!rows.length}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="font-medium">{r.label}</td>
              <td>{r.when || "\u2014"}</td>
              <td className="whitespace-nowrap text-right">
                <Button variant="secondary" disabled={busy} onClick={() => confirm(`Restore "${r.label}"?`) && run(async () => { await r.restore(); })}>Restore</Button>
                {"erase" in r && typeof r.erase === "function" && <>{" "}<Button variant="danger" disabled={busy} onClick={() => confirm(`Delete "${r.label}" forever? This cannot be undone.`) && run(async () => { await (r.erase as () => Promise<void>)(); })}>Delete forever</Button></>}
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
