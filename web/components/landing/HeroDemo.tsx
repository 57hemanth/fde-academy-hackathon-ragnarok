"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Check, Pause, Play } from "lucide-react";
import { EASE } from "./motion";

/*
 * A live product moment: the question types itself, the stages tick, then the answer
 * resolves with its worksheet and a highlighted citation. Driven by one clock (`t`, in ms)
 * so every element is a pure function of time: it pauses on hover, stops off-screen,
 * and shows the final frame when reduced motion is requested.
 */

const QUESTION = "Calculate what we owe on claim CL-26-0004501 after depreciation and deductibles.";
const STAGES = ["Checking access", "Reading the policy wording", "Calculating", "Verifying figures"];
const ROWS: [string, string, string][] = [
  ["Rear door · metal, 10%", "C8 · Sch. A", "₹10,980"],
  ["Tail lamp · plastic, 40%", "C8 · Sch. A", "₹3,360"],
  ["Spoiler and bumper", "C8 · Sch. A", "₹11,570"],
  ["Labour · no depreciation", "C8", "₹6,800"],
  ["Compulsory deductible", "Sch. B", "− ₹1,500"],
];
const TOTAL = 31210;

// Timeline (ms)
const T_TYPE = 300;
const CHAR_MS = 24;
const T_STAGES = T_TYPE + QUESTION.length * CHAR_MS + 250;
const STAGE_MS = 520;
const T_ANSWER = T_STAGES + STAGES.length * STAGE_MS + 150;
const COUNT_MS = 900;
const T_CHIPS = T_ANSWER + 600;
const T_TEXT = T_ANSWER + 800;
const T_ROWS = T_ANSWER + 1000;
const T_CITE = T_ANSWER + 2500;
const T_OUT = 10600;
const LOOP = 11000;
const FINAL = T_CITE + 800;

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 4);
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

function useClock(paused: boolean) {
  const reduce = useReducedMotion();
  const [t, setT] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const visible = useRef(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      if (!paused && visible.current && !document.hidden) setT((x) => (x + dt >= LOOP ? 0 : x + dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, reduce]);

  return { t: reduce ? FINAL : t, ref, reduce };
}

const fade = (on: boolean, y = 6) => ({ opacity: on ? 1 : 0, y: on ? 0 : y });

export default function HeroDemo() {
  const [hover, setHover] = useState(false);
  const [held, setHeld] = useState(false);
  const { t, ref, reduce } = useClock(hover || held);
  const out = t >= T_OUT;

  const typed = QUESTION.slice(0, Math.floor(clamp((t - T_TYPE) / (QUESTION.length * CHAR_MS)) * QUESTION.length));
  const typing = t >= T_TYPE && t < T_STAGES;
  const stage = Math.floor((t - T_STAGES) / STAGE_MS); // -n before, 0..3 running, >=4 done
  const answered = t >= T_ANSWER;
  const amount = TOTAL * easeOut(clamp((t - T_ANSWER) / COUNT_MS));
  const cite = t >= T_CITE;

  return (
    <div
      ref={ref}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="relative"
    >
      <p className="sr-only">
        Example: a claims executive asks Compass to calculate what LaneSure owes on claim CL-26-0004501. Compass checks access, reads the policy wording,
        calculates and verifies the figures, then answers ₹31,210 payable, in force under wording effective 1 October 2026, with a cited worksheet and every figure checked.
      </p>
      <motion.div
        aria-hidden="true"
        animate={{ opacity: out ? 0 : 1 }}
        transition={{ duration: 0.35, ease: EASE }}
        className="overflow-hidden rounded-[18px] bg-surface shadow-[0_0_0_1px_var(--line),0_24px_48px_-24px_rgb(28_25_23/0.25),0_2px_4px_rgb(28_25_23/0.04)]"
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3 sm:px-5">
          <span className="grid size-6 place-items-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent-fg">P</span>
          <span className="text-[13px] font-medium text-ink">Priya</span>
          <span className="text-[13px] text-ink-3">Claims executive</span>
          <span className="tabular ml-auto font-mono text-[11px] text-ink-3">CL-26-0004501</span>
        </div>

        {/* Question */}
        <div className="min-h-[76px] px-4 pt-4 sm:px-5">
          <p className="text-[15px] leading-[1.5] text-ink">
            {typed}
            {(typing || t < T_TYPE) && <span className="lp-caret" />}
          </p>
        </div>

        {/* Stage ticker: four segments fill left to right, label crossfades */}
        <div className="px-4 pt-3 sm:px-5">
          <div className="flex gap-1">
            {STAGES.map((s, i) => (
              <div key={s} className="h-[3px] flex-1 overflow-hidden rounded-full bg-surface-3">
                <div
                  className="h-full origin-left rounded-full bg-navy"
                  style={{
                    transform: `scaleX(${clamp((t - T_STAGES - i * STAGE_MS) / STAGE_MS)})`,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="relative mt-2 h-5 text-[12.5px]">
            {STAGES.map((s, i) => (
              <motion.span
                key={s}
                className="absolute inset-0 flex items-center gap-1.5 text-ink-2"
                initial={false}
                animate={fade(stage === i, 4)}
                transition={{ duration: 0.2, ease: EASE }}
              >
                <span className="size-1.5 rounded-full bg-navy" />
                {s}…
              </motion.span>
            ))}
            <motion.span
              className="absolute inset-0 flex items-center gap-1.5 text-ink-3"
              initial={false}
              animate={fade(stage >= STAGES.length, 4)}
              transition={{ duration: 0.2, ease: EASE }}
            >
              <Check className="size-3.5 text-green" strokeWidth={2.5} />
              4 checks passed
              <span className="ml-auto">3 sources</span>
            </motion.span>
          </div>
        </div>

        {/* Answer */}
        <div className="relative px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
          {/* Skeleton shaped like the answer, shown while the stages run */}
          <motion.div
            initial={false}
            animate={{ opacity: t >= T_STAGES && !answered ? 1 : 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="pointer-events-none absolute inset-x-4 top-3 space-y-3 sm:inset-x-5"
          >
            <div className="h-3 w-48 rounded bg-surface-3" />
            <div className="h-10 w-40 rounded-md bg-surface-3" />
            <div className="flex gap-1.5">
              <div className="h-5 w-40 rounded bg-surface-2" />
              <div className="h-5 w-32 rounded bg-surface-2" />
            </div>
            <div className="h-3 w-full rounded bg-surface-2" />
            <div className="h-3 w-4/5 rounded bg-surface-2" />
          </motion.div>
          <motion.div initial={false} animate={fade(answered, 8)} transition={{ duration: 0.4, ease: EASE }}>
            <p className="text-[12.5px] text-ink-3">Payable after depreciation and deductibles</p>
            <p className="tabular mt-1 text-[40px] font-semibold leading-none tracking-[-0.035em] text-ink sm:text-[44px]">{inr(amount)}</p>
          </motion.div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <motion.span initial={false} animate={fade(t >= T_CHIPS, 4)} transition={{ duration: 0.25, ease: EASE }} className="chip border-transparent bg-green-soft text-green">
              <span className="chip-dot" />
              In force <span className="font-normal opacity-80">· Effective 1 Oct 2026</span>
            </motion.span>
            <motion.span
              initial={false}
              animate={fade(t >= T_CHIPS + 60, 4)}
              transition={{ duration: 0.25, ease: EASE }}
              className="chip border-transparent bg-green-soft text-green"
            >
              <BadgeCheck className="size-3.5" />
              Figures checked
            </motion.span>
          </div>

          <motion.p initial={false} animate={fade(t >= T_TEXT, 4)} transition={{ duration: 0.3, ease: EASE }} className="mt-3 text-[13.5px] leading-relaxed text-ink-2">
            Parts are depreciated by material and age under wording v4, clause C8<span className="cite">1</span>. Nil Depreciation does not apply: this is the
            third own-damage claim of the policy year
            <span
              className="cite transition-[box-shadow,background-color] duration-200"
              style={cite ? { background: "var(--accent)", color: "var(--accent-ink)", boxShadow: "0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent)" } : undefined}
            >
              2
            </span>
            .
          </motion.p>

          <table className="mt-3 w-full text-[13px]">
            <tbody>
              {ROWS.map(([k, c, v], i) => (
                <motion.tr
                  key={k}
                  initial={false}
                  animate={fade(t >= T_ROWS + i * 60, 4)}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  <td className="border-t border-line py-1.5 pr-2 text-ink-2">{k}</td>
                  <td className="hidden border-t border-line py-1.5 pr-2 font-mono text-[11px] text-ink-3 sm:table-cell">{c}</td>
                  <td className="tabular border-t border-line py-1.5 text-right font-medium text-ink">{v}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>

          {/* Citation 2: the clause that decided it */}
          <motion.div
            initial={false}
            animate={fade(cite, 6)}
            transition={{ duration: 0.35, ease: EASE }}
            className="mt-3 rounded-[10px] bg-surface-2 px-3 py-2.5 text-[12.5px] leading-relaxed"
          >
            <p className="flex items-center gap-1.5 font-medium text-ink-2">
              <span className="tabular grid size-4 place-items-center rounded bg-accent text-[10px] font-semibold text-accent-ink">2</span>
              Add-on covers · clause N3
            </p>
            <p className="mt-1 text-ink-2">
              “N3 Clause N1 applies to the{" "}
              <mark className="rounded-[3px] bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] px-0.5 text-ink">first two own-damage claims</mark> intimated in a
              policy year…”
            </p>
          </motion.div>
        </div>
      </motion.div>

      {!reduce && (
        <button
          type="button"
          onClick={() => setHeld((h) => !h)}
          aria-label={held ? "Play the example" : "Pause the example"}
          className="absolute right-3 top-full mt-2 inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] text-ink-3 transition-colors duration-150 hover:text-ink"
        >
          {held ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          {held ? "Play" : hover ? "Paused while you read" : "Pause"}
        </button>
      )}
    </div>
  );
}
