// Compass brand: a compass needle pointing at a section sign (§), the clause that decides the answer.
// The same geometry is used in app/icon.svg and the PNGs in public/ (apple-icon.png 180px, og.png 1200x630).

/** North half of the needle (solid). */
export const MARK_NEEDLE_N = "M19.05 14.2 15.45 23 10.25 17.8Z";
/** South half of the needle (muted). */
export const MARK_NEEDLE_S = "M6.65 26.6 10.25 17.8 15.45 23Z";
/** Section sign, drawn as a stroke so it renders without a font. */
export const MARK_SECTION =
  "M25.33 6.96c0 -1.08 -0.96 -1.8 -2.28 -1.8s-2.28 0.72 -2.28 1.68c0 2.28 4.68 1.68 4.68 4.2 0 1.08 -0.72 1.68 -1.68 1.92M20.77 13.44c0 1.08 0.96 1.8 2.28 1.8s2.28 -0.72 2.28 -1.68c0 -2.28 -4.68 -1.68 -4.68 -4.2 0 -1.08 0.72 -1.68 1.68 -1.92";

export function Mark({ className = "", title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path d={MARK_NEEDLE_N} fill="var(--accent-ink)" />
      <path d={MARK_NEEDLE_S} fill="var(--accent-ink)" opacity="0.5" />
      <path d={MARK_SECTION} fill="none" stroke="var(--accent-ink)" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className = "", markClass = "size-7", textClass = "text-[15px]" }: { className?: string; markClass?: string; textClass?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Mark className={`${markClass} shrink-0`} />
      <span className={`${textClass} font-semibold tracking-[-0.02em] text-ink`}>Compass</span>
    </span>
  );
}
