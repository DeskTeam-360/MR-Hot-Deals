import Link from "next/link";
import { Wordmark } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
      <Wordmark className="text-2xl" />
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-sm text-zinc-500">The page you are looking for does not exist or has moved.</p>
      <Link href="/" className="text-sm font-semibold text-brand-700 hover:underline">Back to home</Link>
    </main>
  );
}
