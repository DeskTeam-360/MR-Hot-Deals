import type { ReactNode } from "react";

/** The phone outline shared by the app previews, so they are always the same size. */
export function PhoneFrame({ header, children }: { header?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-[660px] w-[340px] max-w-full flex-col overflow-hidden rounded-[2.5rem] border-[8px] border-zinc-900 bg-white">
      <div className="bg-brand-600 p-4 text-white">
        <div className="text-2xl font-black italic">Mr. Hot Deals</div>
        {header}
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 [scrollbar-width:none]">{children}</div>
    </div>
  );
}
