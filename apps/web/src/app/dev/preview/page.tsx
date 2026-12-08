"use client";

import { notFound } from "next/navigation";
import { Panel } from "@/components/Panel";
import { Badge, Button, Card, Field, Input, LinkButton, Notice, PageTitle, Select, Stat, Table } from "@/components/ui";

/** Development-only visual check of the portal shell and components (no auth, sample data). */
export default function DevPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Panel
      title="Admin"
      nav={[
        { href: "/dev/preview", label: "Dashboard", icon: "home" },
        { href: "/admin/applications", label: "Applications", icon: "inbox" },
        { href: "/admin/stores", label: "Stores", icon: "store" },
        { href: "/admin/coupons", label: "Coupons", icon: "ticket" },
        { href: "/admin/campaigns", label: "Campaigns", icon: "megaphone" },
        { href: "/admin/categories", label: "Categories", icon: "grid" },
        { href: "/admin/payouts", label: "Payouts", icon: "wallet" },
      ]}
    >
      <PageTitle description="Overview of the Mr. Hot Deals marketplace." actions={<LinkButton href="#">+ New store</LinkButton>}>Dashboard</PageTitle>
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">Needs attention</h2>
      <div className="mb-8 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <Stat label="Pending applications" value={3} accent href="#" />
        <Stat label="Coupons to review" value={5} accent href="#" />
        <Stat label="Edits to review" value={0} href="#" />
        <Stat label="Active stores" value={42} />
        <Stat label="Redemptions" value="1,284" />
      </div>
      <Card title="Stores" description="Every partner store on the platform." actions={<Button variant="secondary">Export</Button>}>
        <Input placeholder="Search stores…" className="max-w-sm mb-4" />
        <Table head={["Name", "Status", "Owner", "Live deals", "Balance", ""]}>
          {[["Joe's Sushi", "approved", "Assigned", 2, "$184.20"], ["Froyo House", "pending", "No owner", 0, "$0.00"], ["Leddo Pizza", "suspended", "Assigned", 1, "$42.00"]].map(([n, s, o, d, b]) => (
            <tr key={n as string}>
              <td className="font-medium text-zinc-900">{n}</td>
              <td><Badge tone={s === "approved" ? "green" : s === "pending" ? "amber" : "red"}>{s}</Badge></td>
              <td>{o === "No owner" ? <span className="text-amber-700">{o}</span> : o}</td>
              <td>{d}</td><td>{b}</td>
              <td className="text-right"><a className="font-medium text-brand-600 hover:text-brand-800" href="#">Manage</a></td>
            </tr>
          ))}
        </Table>
      </Card>
      <Card title="New deal">
        <div className="grid md:grid-cols-2 gap-x-6 gap-y-5">
          <div className="md:col-span-2"><Notice>This deal is live. Your changes will be sent for review.</Notice></div>
          <Field label="Title"><Input placeholder="Free Kids Meal" /></Field>
          <Field label="Discount type"><Select><option>Free item</option></Select></Field>
          <Field label="Price (USD)" hint="0 = free to claim"><Input type="number" defaultValue="0" /></Field>
          <Field label="Cooldown (days)" hint="Empty = no repeat redemption"><Input /></Field>
          <div className="md:col-span-2 flex gap-2"><Button>Submit for review</Button><Button variant="secondary">Save draft</Button><Button variant="danger">End deal</Button></div>
        </div>
      </Card>
    </Panel>
  );
}
