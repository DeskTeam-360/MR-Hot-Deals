"use client";

import { doc, updateDoc, where } from "firebase/firestore";
import { useParams, useRouter } from "next/navigation";
import { Badge, Button, Card, PageTitle, statusTone, useAction } from "@/components/ui";
import { CouponForm, type CouponDoc } from "@/components/CouponForm";
import { ReviewHistory } from "@/components/ReviewHistory";
import { useAuth } from "@/lib/auth";
import { Col } from "@/lib/collections";
import { fb } from "@/lib/firebase";
import { retire } from "@/lib/trash";
import { useCollection, useDoc } from "@/lib/hooks";

export default function EditDealPage() {
  const { id } = useParams<{ id: string }>();
  const { role } = useAuth();
  const router = useRouter();
  const { data: c, loading } = useDoc<CouponDoc>(`${Col.coupons}/${id}`);
  const { busy, run } = useAction();
  // Customers with a usable copy (merchants may only query their own store's wallet entries).
  const { data: held } = useCollection(c ? Col.userCoupons : null,
    [where("storeId", "==", c?.storeId ?? ""), where("couponId", "==", id), where("status", "==", "active")], [c?.storeId, id]);
  if (loading) return <p>Loading…</p>;
  if (!c) return <p>Not found.</p>;
  const owner = role === "merchant_owner";
  return (
    <>
      <PageTitle actions={<>{owner && c.status === "published" && (
        <Button variant="danger" disabled={busy} onClick={() => confirm("End this deal now? It leaves the app and cannot be bought any more. Customers who already have it can still use it.") &&
          run(() => updateDoc(doc(fb().db, Col.coupons, id), { status: "ended" }))}>End deal</Button>
      )}{owner && c.status !== "retiring" && (
        <Button variant="danger" disabled={busy} onClick={() => confirm("Move this deal to trash? Customers who already have it can still use it; it goes to Trash once nobody holds it.") &&
          run(async () => { await retire(id); router.push("/merchant/coupons"); })}>Move to trash</Button>
      )}</>}>
        {c.title} <Badge tone={statusTone(c.status)}>{c.status}</Badge>
      </PageTitle>
      <p className="text-sm text-gray-600 mb-3">
        {held.length === 0 ? "Nobody holds this deal right now." : `${held.length} customer${held.length === 1 ? "" : "s"} still hold this deal and can use it.`}
        {(c.status === "retiring" || c.status === "ended") && held.length > 0 && " It stays usable for them until they use it up or it expires."}
      </p>
      <Card>
        {owner
          ? <CouponForm key={`${c.status}-${c.hasPendingChanges}`} coupon={c} mode="merchant" onSaved={() => router.replace("/merchant/coupons")} />
          : <pre className="text-xs whitespace-pre-wrap">{JSON.stringify({ ...c, id: undefined }, null, 2)}</pre>}
      </Card>
      <ReviewHistory couponId={id} />
    </>
  );
}
