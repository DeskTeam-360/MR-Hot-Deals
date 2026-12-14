import Link from "next/link";

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-zinc-950 text-white">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-brand-600/40 blur-3xl" />
      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 text-center">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-100 ring-1 ring-white/15">Partner &amp; admin portal</span>
        <h1 className="mt-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo_white.png" alt="Mr. Hot Deals" width={800} height={516} className="h-auto w-72 sm:w-96" />
        </h1>
        <p className="mt-4 max-w-xl text-lg text-zinc-300">Manage your deals, locations and redemptions in one place.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold shadow-lg shadow-brand-900/40 hover:bg-brand-500" href="/login">Sign in</Link>
          <Link className="rounded-lg bg-white/10 px-5 py-2.5 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/15" href="/apply">Become a partner</Link>
        </div>
      </div>
    </main>
  );
}
