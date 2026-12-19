"use client";

import Link from "next/link";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, Lock } from "lucide-react";
import { MARK_NEEDLE_N, MARK_NEEDLE_S, MARK_PIVOT, MARK_SECTION, MARK_SECTION_TRANSFORM } from "@/components/brand/Logo";
import { EASE } from "./motion";

/* ------------------------------------------------------------------ The problem: one clause, three versions */

const VERSIONS = [
  { v: "v3", dates: "Effective 1 Apr 2025", text: "Intimate the loss within 7 days", state: "Superseded", strike: true, live: false },
  { v: "v4", dates: "Effective 1 Oct 2026", text: "Intimate the loss within 48 hours", state: "Applies · loss on 20 Nov", strike: false, live: true },
  { v: "v5", dates: "Effective 15 Dec 2026", text: "Intimate the loss within 48 hours", state: "Not yet in force on 20 Nov", strike: false, live: false },
];

export function VersionStack() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const reduce = useReducedMotion();
  const on = inView || !!reduce;

  return (
    <div ref={ref} className="relative">
      <p className="lp-eyebrow mb-3">Private Car wording · clause F1</p>
      <ol className="space-y-2">
        {VERSIONS.map((r, i) => {
          const live = r.live;
          const delay = reduce ? 0 : 0.25 + i * 0.35;
          return (
            <li
              key={r.v}
              className={`relative grid grid-cols-[36px_1fr] items-center gap-x-3 gap-y-2 rounded-xl sm:grid-cols-[44px_1fr_auto] px-4 py-3.5 ${
                live ? "bg-surface shadow-[0_0_0_1.5px_var(--navy),0_8px_24px_-12px_rgb(35_59_94/0.3)]" : "bg-surface shadow-[0_0_0_1px_var(--line)]"
              }`}
            >
              <span className="font-mono text-[12px] text-ink-3">{r.v}</span>
              <div className="min-w-0">
                <p className="relative inline-block text-[15px] text-ink">
                  {r.text}
                  {r.strike && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute left-0 right-0 top-1/2 h-px origin-left bg-ink-3"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: on ? 1 : 0 }}
                      transition={{ duration: 0.5, ease: EASE, delay }}
                    />
                  )}
                </p>
                <p className="tabular mt-0.5 text-[12.5px] text-ink-3">{r.dates}</p>
              </div>
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: on ? 1 : 0 }}
                transition={{ duration: 0.3, ease: EASE, delay: delay + 0.2 }}
                className={`chip col-start-2 justify-self-start border-transparent sm:col-start-auto ${live ? "bg-green-soft text-green" : "bg-surface-2 text-ink-3"}`}
              >
                {live && <span className="chip-dot" />}
                {r.state}
              </motion.span>
            </li>
          );
        })}
        <li className="relative grid grid-cols-[36px_1fr] items-center gap-x-3 gap-y-2 rounded-xl sm:grid-cols-[44px_1fr_auto] border border-dashed border-line-strong px-4 py-3.5">
          <span className="font-mono text-[12px] text-ink-3">Circ.</span>
          <div className="min-w-0">
            <p className="relative inline-block text-[15px] text-ink-2">
              LS/CL/2026/33 · photo-only assessment
              <motion.span
                aria-hidden="true"
                className="absolute left-0 right-0 top-1/2 h-px origin-left bg-red"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: on ? 1 : 0 }}
                transition={{ duration: 0.5, ease: EASE, delay: reduce ? 0 : 1.4 }}
              />
            </p>
            <p className="mt-0.5 text-[12.5px] text-ink-3">Scanned circular · withdrawn by LS/CL/2026/36 from 20 Oct 2026</p>
          </div>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: on ? 1 : 0 }}
            transition={{ duration: 0.3, ease: EASE, delay: reduce ? 0 : 1.6 }}
            className="chip col-start-2 justify-self-start border-transparent bg-red-soft text-red sm:col-start-auto"
          >
            Withdrawn
          </motion.span>
        </li>
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ Bento: dated evidence graph */

export function EvidenceGraph() {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduce = useReducedMotion();
  const on = inView || !!reduce;
  const draw = (d: number) => ({
    initial: { pathLength: reduce ? 1 : 0, opacity: reduce ? 1 : 0 },
    animate: on ? { pathLength: 1, opacity: 1 } : {},
    transition: { duration: 0.8, ease: EASE, delay: reduce ? 0 : d },
  });
  const node = (d: number) => ({
    initial: { opacity: reduce ? 1 : 0, y: reduce ? 0 : 6 },
    animate: on ? { opacity: 1, y: 0 } : {},
    transition: { duration: 0.45, ease: EASE, delay: reduce ? 0 : d },
  });

  return (
    <svg ref={ref} viewBox="0 0 520 220" className="h-auto w-full" role="img" aria-labelledby="eg-title">
      <title id="eg-title">Endorsement E-07 amends section 7.3 of the wording. A towing question about a loss after E-07 took effect is answered from the amended rule; a draft endorsement is never applied.</title>
      {/* time axis */}
      <line x1="16" y1="196" x2="504" y2="196" stroke="var(--line-strong)" />
      {[
        [40, "Wording issued"],
        [270, "E-07 takes effect"],
        [458, "Loss date"],
      ].map(([x, l]) => (
        <g key={l as string}>
          <line x1={x as number} y1="191" x2={x as number} y2="201" stroke="var(--line-strong)" />
          <text x={x as number} y="216" textAnchor="middle" fontSize="11" fill="var(--ink-3)" className="tabular">
            {l}
          </text>
        </g>
      ))}

      {/* edges */}
      <motion.path d="M150 70 C 210 70, 220 70, 268 70" fill="none" stroke="var(--navy)" strokeWidth="1.5" {...draw(0.35)} />
      <motion.path d="M150 70 C 210 70, 200 140, 268 140" fill="none" stroke="var(--line-strong)" strokeWidth="1.5" strokeDasharray="3 4" {...draw(0.6)} />
      <motion.path d="M392 70 C 420 70, 430 100, 446 120" fill="none" stroke="var(--navy)" strokeWidth="1.5" {...draw(1.0)} />

      {/* nodes */}
      <motion.g {...node(0.1)}>
        <rect x="20" y="50" width="130" height="40" rx="10" fill="var(--surface)" stroke="var(--line-strong)" />
        <text x="34" y="67" fontSize="11" fill="var(--ink-3)" fontFamily="var(--font-mono)">
          § 7.3
        </text>
        <text x="34" y="82" fontSize="12.5" fill="var(--ink)">
          Towing limit
        </text>
      </motion.g>
      <motion.g {...node(0.55)}>
        <rect x="268" y="50" width="124" height="40" rx="10" fill="var(--navy-soft)" stroke="var(--navy)" />
        <text x="282" y="67" fontSize="11" fill="var(--navy)" fontFamily="var(--font-mono)">
          E-07
        </text>
        <text x="282" y="82" fontSize="12.5" fill="var(--ink)">
          Endorsement
        </text>
      </motion.g>
      <motion.g {...node(0.8)}>
        <rect x="268" y="120" width="124" height="40" rx="10" fill="var(--surface)" stroke="var(--line)" strokeDasharray="3 3" />
        <text x="282" y="137" fontSize="11" fill="var(--ink-3)" fontFamily="var(--font-mono)">
          Draft
        </text>
        <text x="282" y="152" fontSize="12.5" fill="var(--ink-3)">
          Never applied
        </text>
      </motion.g>
      <motion.g {...node(1.25)}>
        <circle cx="458" cy="132" r="7" fill="var(--navy)" />
        <text x="458" y="160" textAnchor="middle" fontSize="11.5" fill="var(--ink-2)">
          Question
        </text>
      </motion.g>
      <motion.text {...node(0.7)} x="209" y="62" textAnchor="middle" fontSize="11" fill="var(--navy)" fontStyle="italic">
        amends
      </motion.text>
    </svg>
  );
}

/* ------------------------------------------------------------------ Bento: trace timeline */

const TRACE: [string, number, number][] = [
  ["Input guard", 0, 4],
  ["Supervisor", 4, 14],
  ["Documents", 18, 46],
  ["Claim file", 18, 22],
  ["Calculations", 64, 12],
  ["Output guard", 78, 8],
];

export function TraceBars() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const reduce = useReducedMotion();
  return (
    <div ref={ref} className="space-y-2">
      {TRACE.map(([l, start, w], i) => (
        <div key={l} className="grid grid-cols-[92px_1fr] items-center gap-3 text-[12px]">
          <span className="truncate text-ink-3">{l}</span>
          <div className="relative h-2">
            <motion.div
              className="absolute top-0 h-2 origin-left rounded-full bg-navy"
              style={{ left: `${start}%`, width: `${w}%`, opacity: l.includes("guard") ? 0.55 : 1 }}
              initial={{ scaleX: reduce ? 1 : 0 }}
              animate={inView || reduce ? { scaleX: 1 } : {}}
              transition={{ duration: 0.5, ease: EASE, delay: reduce ? 0 : 0.15 + i * 0.12 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Roles: four personas */

type Role = {
  as: string;
  name: string;
  role: string;
  q: string;
  lead: string;
  value?: string;
  chips: [string, "green" | "accent" | "amber" | "neutral"][];
  body: string;
  lines?: [string, string][];
};

const ROLES: Role[] = [
  {
    as: "priya",
    name: "Priya",
    role: "Claims executive",
    q: "Calculate what we owe on claim CL-26-0004501 after depreciation and deductibles.",
    lead: "Payable after depreciation and deductibles",
    value: "₹31,210",
    chips: [
      ["In force · Effective 1 Oct 2026", "green"],
      ["Figures checked", "green"],
    ],
    body: "A line-by-line worksheet, each rate cited to clause C8 and Schedule A, with the policy-year claim count that ruled out Nil Depreciation.",
    lines: [
      ["Parts after depreciation", "₹25,910"],
      ["Labour", "₹6,800"],
      ["Compulsory deductible", "− ₹1,500"],
    ],
  },
  {
    as: "rajesh",
    name: "Rajesh",
    role: "Claims manager",
    q: "Does the SIU recommend rejecting claim CL-26-0005252?",
    lead: "Restricted investigation notes",
    chips: [
      ["Claims managers only", "amber"],
      ["Source: SIU note on the claim file", "neutral"],
    ],
    body: "Managers see the SIU recommendation, who wrote it and when, quoted from the claim file. Ask the same question as an executive and Compass declines, and says why.",
  },
  {
    as: "vikram",
    name: "Vikram",
    role: "Customer",
    q: "How much will LaneSure pay on my claim CL-26-0001231?",
    lead: "Your claim, in plain words",
    chips: [
      ["Your claims only", "green"],
      ["English · Hinglish · voice", "neutral"],
    ],
    body: "The amount, how it was worked out without the jargon, and what happens next. Ask about someone else’s claim and the answer is a polite no.",
  },
  {
    as: "karan",
    name: "Karan",
    role: "Authorised family member",
    q: "My father Vikram Bose has authorised me in writing. What is the status of his claim CL-26-0002846?",
    lead: "Access checked against the file",
    chips: [
      ["Written authorisation on file", "green"],
      ["This claim only", "neutral"],
    ],
    body: "Compass checks the authorisation recorded on the claim, not the sentence in the question. With it, Karan sees the status. Without it, nothing.",
  },
];

const tone = { green: "bg-green-soft text-green", accent: "bg-accent-soft text-accent-fg", amber: "bg-amber-soft text-amber", neutral: "bg-surface-2 text-ink-2" };

export function Roles() {
  const [i, setI] = useState(0);
  const r = ROLES[i];
  const reduce = useReducedMotion();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + ROLES.length) % ROLES.length;
    setI(n);
    tabs.current[n]?.focus();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:gap-10">
      <div role="tablist" aria-label="Who is asking" aria-orientation="vertical" onKeyDown={onKey} className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {ROLES.map((p, n) => (
          <button
            key={p.as}
            ref={(el) => {
              tabs.current[n] = el;
            }}
            role="tab"
            id={`role-tab-${p.as}`}
            aria-selected={i === n}
            aria-controls="role-panel"
            tabIndex={i === n ? 0 : -1}
            onClick={() => setI(n)}
            className="relative shrink-0 rounded-xl px-4 py-3 text-left transition-colors duration-150"
          >
            {i === n && (
              <motion.span
                layoutId="role-pill"
                className="absolute inset-0 rounded-xl bg-surface shadow-[0_0_0_1px_var(--line),0_4px_12px_-6px_rgb(28_25_23/0.15)]"
                transition={{ duration: 0.25, ease: EASE }}
              />
            )}
            <span className="relative block text-[15px] font-medium text-ink">{p.name}</span>
            <span className={`relative block text-[13px] ${i === n ? "text-accent-fg" : "text-ink-3"}`}>{p.role}</span>
          </button>
        ))}
      </div>

      <div id="role-panel" role="tabpanel" aria-labelledby={`role-tab-${r.as}`} className="relative min-h-[360px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={r.as}
            initial={{ opacity: 0, y: reduce ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduce ? 0 : -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.25, ease: EASE }}
            className="rounded-[18px] bg-surface p-5 shadow-[0_0_0_1px_var(--line)] sm:p-7"
          >
            <p className="flex items-start gap-2.5 text-[15px] text-ink">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent-fg">{r.name[0]}</span>
              <span>{r.q}</span>
            </p>
            <div className="mt-6 border-t border-line pt-5">
              <p className="text-[13px] text-ink-3">{r.lead}</p>
              {r.value ? (
                <p className="tabular mt-1 text-[40px] font-semibold leading-none tracking-[-0.035em]">{r.value}</p>
              ) : (
                <p className="mt-2 flex items-center gap-2 text-[15px] text-ink-2">
                  <Lock className="size-4 text-ink-3" aria-hidden="true" /> Decided before any model reads the question
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.chips.map(([c, t]) => (
                  <span key={c} className={`chip border-transparent ${tone[t]}`}>
                    {c}
                  </span>
                ))}
              </div>
              <p className="mt-4 max-w-[58ch] text-[15px] leading-relaxed text-ink-2">{r.body}</p>
              {r.lines && (
                <dl className="mt-4 max-w-md text-[14px]">
                  {r.lines.map(([k, v]) => (
                    <div key={k} className="flex justify-between border-t border-line py-2">
                      <dt className="text-ink-2">{k}</dt>
                      <dd className="tabular font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
            <Link href={`/app/?as=${r.as}&q=${encodeURIComponent(r.q)}`} className="lp-link mt-6 inline-flex items-center gap-1 text-[14px] font-medium text-accent-fg">
              Ask this as {r.name} <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Closing: the mark, needle swinging to the clause */

export function SwingMark() {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  return (
    <svg ref={ref} viewBox="0 0 32 32" className="size-20" aria-hidden="true">
      <motion.g
        style={{ transformOrigin: `${MARK_PIVOT.x}px ${MARK_PIVOT.y}px`, transformBox: "view-box" }}
        initial={{ rotate: reduce ? 0 : -80 }}
        animate={inView || reduce ? { rotate: 0 } : {}}
        transition={{ type: "spring", stiffness: 120, damping: 11, mass: 0.8, delay: 0.15 }}
      >
        <path d={MARK_NEEDLE_S} fill="var(--ink)" />
        <path d={MARK_NEEDLE_N} fill="var(--accent)" />
      </motion.g>
      <circle cx={MARK_PIVOT.x} cy={MARK_PIVOT.y} r="1.15" fill="var(--surface-2)" />
      <g transform={MARK_SECTION_TRANSFORM}>
        <path d={MARK_SECTION} fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}
