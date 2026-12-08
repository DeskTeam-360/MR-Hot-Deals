import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 bg-[#D7092B] text-white p-6">
      <h1 className="text-5xl font-black italic">Mr. Hot Deals</h1>
      <div className="flex gap-3">
        <Link className="rounded-full bg-white text-[#D7092B] px-5 py-2 font-bold" href="/login">Sign In</Link>
        <Link className="rounded-full border border-white px-5 py-2 font-bold" href="/apply">Become a Partner</Link>
      </div>
    </main>
  );
}
