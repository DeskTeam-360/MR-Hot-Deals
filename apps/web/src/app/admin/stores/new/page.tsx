"use client";

import { useRouter } from "next/navigation";
import { Card, PageTitle } from "@/components/ui";
import { StoreForm } from "@/components/StoreForm";

export default function NewStorePage() {
  const router = useRouter();
  return (
    <>
      <PageTitle>New store</PageTitle>
      <Card><StoreForm admin onSaved={(id) => router.replace(`/admin/stores/${id}`)} /></Card>
    </>
  );
}
