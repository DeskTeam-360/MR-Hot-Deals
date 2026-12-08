"use client";

import { useParams } from "next/navigation";
import { Badge, Button, Card, ErrorText, PageTitle, statusTone, useAction } from "@/components/ui";
import { CouponForm, type CouponDoc } from "@/components/CouponForm";
import { ChangeList, ReviewHistory } from "@/components/ReviewHistory";
import { Col } from "@/lib/collections";
import { call } from "@/lib/firebase";
import { useDoc } from "@/lib/hooks";

export default function CouponDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: c, loading } = useDoc<CouponDoc>(`${Col.coupons}/${id}`);
  const { busy, error, run } = useAction();
  if (loading) return <p>Loading…</p>;
  if (!c) return <p>Not found.</p>;

  const needsReview = c.status === "pendingReview" || c.hasPendingChanges;
  const review = (approve: boolean) => {
    const reason = approve ? null : prompt("Reason for rejection?");
    if (!approve && !reason) return;
    run(() => call("reviewCoupon", { couponId: id, approve, reason }));
  };

  return (
    <>
      <PageTitle>{c.title} <Badge tone={statusTone(c.status)}>{c.status}</Badge></PageTitle>
      {needsReview && (
        <Card title={c.hasPendingChanges ? "Merchant submitted changes to a live deal" : "Waiting for review"}>
          {c.hasPendingChanges && (
            <ChangeList changes={Object.fromEntries(Object.entries(c.pendingChanges ?? {})
              .filter(([k, v]) => JSON.stringify(v) !== JSON.stringify((c as unknown as Record<string, unknown>)[k]))
              .map(([k, v]) => [k, { from: (c as unknown as Record<string, unknown>)[k], to: v }]))} />
          )}
          <div className="flex gap-2 mt-2">
            <Button disabled={busy} onClick={() => review(true)}>Approve</Button>
            <Button variant="danger" disabled={busy} onClick={() => review(false)}>Reject</Button>
          </div>
          <ErrorText>{error}</ErrorText>
        </Card>
      )}
      <Card title="Edit (admin saves directly)">
        <CouponForm key={`${c.id}-${c.status}-${c.hasPendingChanges}`} coupon={c} mode="admin" />
      </Card>
      <ReviewHistory couponId={id} />
    </>
  );
}
