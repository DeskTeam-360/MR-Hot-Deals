"use client";

import { doc, updateDoc, where } from "firebase/firestore";
import { useState } from "react";
import { Button, Card, ErrorText, Field, Input, PageTitle, Table, useAction } from "@/components/ui";
import type { LocationDoc } from "@/components/LocationsManager";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { call, fb } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";

type Member = { role: "owner" | "staff"; email?: string; displayName?: string; allowedLocationIds: string[] };

export default function StaffPage() {
  const { storeId, role, actingAsAdmin } = useAuth();
  const { data: team } = useCollection<Member>(storeId ? Col.merchantUsers : null, [where("storeId", "==", storeId)], [storeId]);
  const { data: locations } = useCollection<LocationDoc>(storeId ? `${Col.stores}/${storeId}/${Col.locations}` : null, [], [storeId]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [invite, setInvite] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  if (role !== "merchant_owner") return <p>Only the store owner can manage staff.</p>;

  const toggleLoc = (m: Member & { id: string }, locId: string) => {
    const next = m.allowedLocationIds.includes(locId) ? m.allowedLocationIds.filter((x) => x !== locId) : [...m.allowedLocationIds, locId];
    run(() => updateDoc(doc(fb().db, Col.merchantUsers, m.id), { allowedLocationIds: next }));
  };

  return (
    <>
      <PageTitle>Staff</PageTitle>
      <Card title="Add staff account">
        <p className="text-sm text-zinc-600 mb-3">Staff use the Mr. Hot Deals Merchant app to scan customer coupons.</p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            const r = actingAsAdmin
              ? await call<{ inviteLink: string }>("adminCreateUser", { email, displayName: name, type: "merchant_staff", storeId })
              : await call<{ inviteLink: string }>("createStaff", { email, displayName: name });
            setInvite(r.inviteLink);
            setEmail(""); setName("");
          });
        }}>
          <Field label="Name"><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Button disabled={busy}>Create</Button>
        </form>
        {invite && <p className="text-sm mt-2 break-all">Send this set-password link to the staff member: <a className="font-medium text-brand-600 hover:text-brand-800" href={invite}>{invite}</a></p>}
        <ErrorText>{error}</ErrorText>
      </Card>
      <Card title="Team">
        <Table head={["Name", "Email", "Role", "Allowed locations (none = all)"]} empty={!team.length}>
          {team.map((m) => (
            <tr key={m.id}>
              <td>{m.displayName ?? "—"}</td><td>{m.email ?? "—"}</td><td>{m.role}</td>
              <td>
                {m.role === "owner" ? "All" : (
                  <div className="flex flex-wrap gap-3">
                    {locations.map((l) => (
                      <label key={l.id} className="text-xs flex items-center gap-1">
                        <input type="checkbox" checked={m.allowedLocationIds.includes(l.id)} onChange={() => toggleLoc(m, l.id)} />
                        {l.label ?? l.address}
                      </label>
                    ))}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
