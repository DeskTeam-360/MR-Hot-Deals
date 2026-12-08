import type { Timestamp } from "firebase/firestore";

export const money = (cents?: number, currency = "usd") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format((cents ?? 0) / 100);

export const date = (t?: Timestamp | null) => (t ? t.toDate().toLocaleString() : "—");

export const toCents = (v: string) => Math.round(Number(v || 0) * 100);
export const fromCents = (c?: number) => ((c ?? 0) / 100).toString();

export const splitList = (v: string) => v.split(/\n|,/).map((s) => s.trim()).filter(Boolean);
export const lines = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean);
