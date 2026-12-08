/** Round profile picture, falling back to the first letter of the name. */
export function Avatar({ url, name, className = "h-9 w-9 text-sm" }: { url?: string | null; name?: string | null; className?: string }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className={`shrink-0 rounded-full object-cover ring-1 ring-zinc-200 ${className}`} />;
  }
  return (
    <div className={`grid shrink-0 place-items-center rounded-full bg-brand-100 font-semibold text-brand-700 ${className}`}>
      {(name || "?").charAt(0).toUpperCase()}
    </div>
  );
}
