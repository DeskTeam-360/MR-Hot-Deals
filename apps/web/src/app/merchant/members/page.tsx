"use client";

import { MembersList } from "@/components/MembersList";
import { useAuth } from "@/lib/auth";

export default function MembersPage() {
  const { storeId } = useAuth();
  return <MembersList storeId={storeId} />;
}
