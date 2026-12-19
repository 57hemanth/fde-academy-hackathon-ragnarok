"use client";

import { animate, motion, useInView, useReducedMotion, type Variants } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** One easing family for the whole page: a soft, decisive ease-out. */
export const EASE = [0.22, 1, 0.36, 1] as const;
/** UI feedback 150-250 ms, section reveals 400-600 ms. */
export const DUR = { ui: 0.2, reveal: 0.55 } as const;

const VIEW = { once: true, amount: 0.25 } as const;

/** Fades and rises a block once when it scrolls into view. */
export function Reveal({ children, className, delay = 0, y = 14 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEW}
      transition={{ duration: DUR.reveal, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

const parent: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const child: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

/** Staggers its <StaggerItem> children by 50 ms when the group enters the viewport. */
export function Stagger({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "ul" | "ol" | "dl" }) {
  const Tag = motion[as];
  return (
    <Tag className={className} variants={parent} initial="hidden" whileInView="show" viewport={VIEW}>
      {children}
    </Tag>
  );
}

export function StaggerItem({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "li" }) {
  const Tag = motion[as];
  return (
    <Tag className={className} variants={child}>
      {children}
    </Tag>
  );
}

/**
 * Counts up to `to` once in view. The final value is rendered invisibly underneath,
 * so the width never changes while digits roll.
 */
export function CountUp({ to, decimals = 0, prefix = "", suffix = "", duration = 1.2 }: { to: number; decimals?: number; prefix?: string; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const [v, setV] = useState(0);
  const fmt = (n: number) => prefix + n.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

  useEffect(() => {
    if (!inView || reduce) return;
    const c = animate(0, to, { duration, ease: EASE, onUpdate: setV });
    return () => c.stop();
  }, [inView, reduce, to, duration]);

  return (
    <span ref={ref} className="relative inline-block">
      <span className="invisible" aria-hidden="true">
        {fmt(to)}
      </span>
      <span className="absolute inset-0" aria-hidden="true">
        {fmt(reduce ? to : v)}
      </span>
      <span className="sr-only">{fmt(to)}</span>
    </span>
  );
}
