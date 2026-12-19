// Compass brand: a compass needle (north half vermilion, south half ink) pointing at a small section sign (§),
// the clause that decides the answer. The same geometry is used in app/icon.svg and the PNGs in public/
// (apple-icon.png 180px, og.png 1200x630).

/** Pivot of the needle, used for rotation. */
export const MARK_PIVOT = { x: 14, y: 19 };
/** North half of the needle (vermilion), pointing up and right at the section sign. */
export const MARK_NEEDLE_N = "M22.6 9.4 16.24 21 11.76 17Z";
/** South half of the needle (ink). */
export const MARK_NEEDLE_S = "M5.4 28.6 11.76 17 16.24 21Z";
/** Section sign, drawn as a stroke so it renders without a font (in its own 10-unit box; see MARK_SECTION_TRANSFORM). */
export const MARK_SECTION =
  "M25.33 6.96c0 -1.08 -0.96 -1.8 -2.28 -1.8s-2.28 0.72 -2.28 1.68c0 2.28 4.68 1.68 4.68 4.2 0 1.08 -0.72 1.68 -1.68 1.92M20.77 13.44c0 1.08 0.96 1.8 2.28 1.8s2.28 -0.72 2.28 -1.68c0 -2.28 -4.68 -1.68 -4.68 -4.2 0 -1.08 0.72 -1.68 1.68 -1.92";
/** Places the section sign small, top right, where the needle points. */
export const MARK_SECTION_TRANSFORM = "translate(25.2 0.9) scale(0.6) translate(-20.77 -5.16)";

export function Mark({ className = "", title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <path d={MARK_NEEDLE_S} fill="var(--ink)" />
      <path d={MARK_NEEDLE_N} fill="var(--accent)" />
      <circle cx={MARK_PIVOT.x} cy={MARK_PIVOT.y} r="1.15" fill="var(--bg)" />
      <g transform={MARK_SECTION_TRANSFORM}>
        <path d={MARK_SECTION} fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function Logo({ className = "", markClass = "size-7", textClass = "text-[22px]" }: { className?: string; markClass?: string; textClass?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <Mark className={`${markClass} shrink-0`} />
      <span className={`${textClass} font-display leading-none tracking-[-0.01em] text-ink`} translate="no">
        Compass
      </span>
    </span>
  );
}
