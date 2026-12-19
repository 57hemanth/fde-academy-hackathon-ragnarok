"use client";

import { useState } from "react";
import { AlertTriangle, ArrowUpRight, Check, ChevronDown, Copy, Square, Volume2 } from "lucide-react";
import type { AskResponse, Evidence } from "@/lib/api";
import { findEvidence, fmtDate, fmtValue, friendlySource, md, plain, reflow, splitAnswer, withCitations } from "@/lib/format";
import Worksheet from "./Worksheet";
import TraceTimeline, { type TraceState } from "./TraceTimeline";

export const STALE = /supersed|expired|draft|withdrawn|lapsed|proposed|future|other_insurer/i;

export function StatusChip({ status, effective }: { status?: string; effective?: string }) {
  if (!status) return null;
  const stale = STALE.test(status);
  const label = status === "in_force" ? "In force" : status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  const eff = fmtDate(effective);
  return (
    <span className={`chip ${stale ? "border-amber-line bg-amber-soft text-amber" : "border-transparent bg-green-soft text-green"}`}>
      <span className="chip-dot" aria-hidden="true" />
      {label}
      {eff && <span className="font-normal opacity-80">· Effective {eff}</span>}
    </span>
  );
}

export interface AnswerProps {
  question: string;
  asker: string;
  askedAt: number;
  fromVoice: boolean;
  data: AskResponse;
  staff: boolean;
  speaking: boolean;
  canSpeak: boolean;
  trace: TraceState;
  onLoadTrace: () => void;
  onRetryTrace: () => void;
  onSpeak: () => void;
  onStopSpeak: () => void;
  helpItems: { title: string; q: string }[];
  onAsk: (q: string) => void;
}

const time = (t: number) => new Date(t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function primaryEvidence(data: AskResponse): Evidence | undefined {
  const ev = data.evidence || [];
  return ev.find((e) => e.status && STALE.test(e.status)) || ev.find((e) => /wording/i.test(e.cite) && e.status) || ev.find((e) => e.status);
}

/** First sentence of a block of text, and the rest. */
function firstSentence(t: string): [string, string] {
  const s = plain(t).replace(/\s+/g, " ").trim();
  const m = s.match(/^(.{12,260}?[.!?])(\s+)(?=[A-Z0-9₹"(])/);
  return m ? [m[1], s.slice(m[0].length)] : [s, ""];
}

function Toggle({ open, onClick, children }: { open: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className={`press inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[14px] font-medium transition-colors duration-150 ${
        open ? "bg-ink text-bg" : "text-ink shadow-[0_0_0_1px_var(--line-strong)_inset] hover:bg-surface-2"
      }`}
    >
      {children}
      <ChevronDown className={`size-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
    </button>
  );
}

export default function AnswerCard(p: AnswerProps) {
  const { data, staff } = p;
  const [copied, setCopied] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [openSrc, setOpenSrc] = useState<number | null>(null);
  const sources = data.sources || [];

  const header = (
    <header className="flex items-baseline gap-2 text-[13px] text-ink-3">
      <p className="min-w-0 flex-1">
        <span className="text-ink-2">{p.asker}</span>
        {p.fromVoice ? " asked by voice" : " asked"} · {time(p.askedAt)}
        <span className="mt-0.5 block text-[14px] leading-snug text-ink-2">{p.question}</span>
      </p>
      {p.speaking && (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-accent-fg" aria-live="polite">
          <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} className="speaking-bar h-full w-[2px] rounded-sm bg-accent" style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </span>
          Reading aloud
        </span>
      )}
    </header>
  );

  const quiet = (
    <div className="ml-auto flex items-center gap-0.5">
      {p.canSpeak &&
        (p.speaking ? (
          <button type="button" onClick={p.onStopSpeak} className="press btn btn-ghost h-9 px-2" aria-label="Stop reading aloud">
            <Square className="size-3.5" aria-hidden="true" />
          </button>
        ) : (
          <button type="button" onClick={p.onSpeak} className="press btn btn-ghost h-9 px-2" aria-label="Read this answer aloud">
            <Volume2 className="size-4" aria-hidden="true" />
          </button>
        ))}
      <button
        type="button"
        className="press btn btn-ghost h-9 px-2"
        aria-label={copied ? "Copied" : "Copy the answer"}
        onClick={() =>
          navigator.clipboard?.writeText(plain(data.answer)).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
        }
      >
        {copied ? <Check className="size-4 text-green" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );

  /* ---------- Declined: calm one-liner and two things to ask instead ---------- */
  if (data.refused) {
    const [reason] = firstSentence(data.answer || "");
    return (
      <article aria-label="Declined answer" className="enter rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
        {header}
        <p className="font-display mt-4 text-[28px] leading-[1.15] text-ink sm:text-[32px]">I can&apos;t share that.</p>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{reason || "That information belongs to someone else, or to another role."}</p>
        {p.helpItems.length > 0 && (
          <div className="mt-5">
            <p className="text-[13px] text-ink-3">You can ask about:</p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {p.helpItems.slice(0, 2).map((h) => (
                <button
                  key={h.q}
                  type="button"
                  onClick={() => p.onAsk(h.q)}
                  className="press group inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-2 text-left text-[14px] text-ink shadow-[0_0_0_1px_var(--line-strong)_inset] hover:bg-surface-2"
                >
                  {h.title}
                  <ArrowUpRight className="size-3.5 text-ink-3" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="mt-4 flex">{quiet}</div>
      </article>
    );
  }

  /* ---------- Answer ---------- */
  const value = fmtValue(data.value, data.answer);
  const { verdict, body } = splitAnswer(data.answer || "No answer text was returned.");
  // Headline: the value, or the first sentence. Why: one plain sentence. The rest lives under "How I got this".
  let headline: string;
  let why: string;
  let rest: string;
  if (value) {
    headline = value;
    [why, rest] = firstSentence(verdict ? verdict + " " + body : body);
  } else {
    [headline, rest] = firstSentence(verdict ? verdict + " " + body : body);
    [why, rest] = rest ? firstSentence(rest) : ["", ""];
  }
  const restHtml = rest ? withCitations(md(rest), sources) : "";
  const ev = primaryEvidence(data);
  const g = data.grounding;
  const gScore = g && typeof g.score === "number" ? Math.round(g.score * 100) : null;
  const bigValue = !!value;

  const toggleHow = () => {
    const next = !howOpen;
    setHowOpen(next);
    if (next && staff) p.onLoadTrace();
  };

  return (
    <article aria-label="Answer" className="enter rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      {header}

      <p
        className={
          bigValue
            ? "tabular mt-4 text-[44px] font-semibold leading-none tracking-[-0.035em] text-ink sm:text-[52px]"
            : "font-display mt-4 text-[26px] leading-[1.2] text-ink sm:text-[30px]"
        }
      >
        {headline}
      </p>
      {why && <p className="mt-3 max-w-[62ch] text-[16px] leading-relaxed text-ink-2">{why}</p>}

      {(ev?.status || (staff && gScore != null)) && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {ev?.status && <StatusChip status={ev.status} effective={ev.effective} />}
          {staff && gScore != null && (
            <span className={`chip ${g?.passed === false ? "border-amber-line bg-amber-soft text-amber" : "border-transparent bg-green-soft text-green"}`}>
              <Check className="size-3" aria-hidden="true" />
              {g?.passed === false ? `Figures checked ${gScore}%` : "Figures checked"}
            </span>
          )}
        </div>
      )}

      {!!data.flags?.length && (
        <div className="mt-4 rounded-lg border border-amber-line bg-amber-soft px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-amber">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            Please note
          </p>
          <ul className="mt-1 space-y-0.5 text-[13px] text-ink">
            {data.flags.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {sources.length > 0 && (
        <div className="mt-5">
          <p className="text-[13px] text-ink-3">Based on</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {sources.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setHowOpen(true);
                  setOpenSrc(i);
                  if (staff) p.onLoadTrace();
                }}
                className="press inline-flex min-h-8 items-center rounded-md bg-surface-2 px-2.5 text-[13px] text-ink-2 hover:bg-surface-3 hover:text-ink"
              >
                {friendlySource(s)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {data.worksheet && (
          <Toggle open={calcOpen} onClick={() => setCalcOpen((o) => !o)}>
            See the calculation
          </Toggle>
        )}
        <Toggle open={howOpen} onClick={toggleHow}>
          How I got this
        </Toggle>
        {quiet}
      </div>

      {data.worksheet && (
        <div className="reveal" data-open={calcOpen}>
          <div>
            <div className="pt-4">
              <Worksheet ws={data.worksheet} staff={staff} />
            </div>
          </div>
        </div>
      )}

      <div className="reveal" data-open={howOpen}>
        <div>
          <div className="space-y-6 pt-5">
            {restHtml && (
              <section>
                <h3 className="text-[13px] font-medium text-ink-3">In full</h3>
                <div className="prose-answer mt-1.5 text-[14px]" dangerouslySetInnerHTML={{ __html: restHtml }} />
              </section>
            )}

            {!!data.next_steps?.length && (
              <section>
                <h3 className="text-[13px] font-medium text-ink-3">Next steps</h3>
                <ul className="mt-1.5 space-y-1 text-[14px] text-ink">
                  {data.next_steps.map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="tabular w-4 shrink-0 text-ink-3">{i + 1}.</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {sources.length > 0 && (
              <section>
                <h3 className="text-[13px] font-medium text-ink-3">The words it relies on</h3>
                <ol className="mt-1.5 space-y-0.5">
                  {sources.map((s, i) => {
                    const e = findEvidence(data, s);
                    const open = openSrc === i;
                    return (
                      <li key={i}>
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() => setOpenSrc(open ? null : i)}
                          className="press -mx-2 flex min-h-10 w-[calc(100%+16px)] items-center gap-2 rounded-md px-2 text-left text-[14px] text-ink hover:bg-surface-2"
                        >
                          <span className="tabular w-4 text-[12px] text-ink-3">{i + 1}.</span>
                          <span className="min-w-0 flex-1">{friendlySource(s)}</span>
                          {e?.status && STALE.test(e.status) && <StatusChip status={e.status} />}
                          <ChevronDown className="chev size-4 text-ink-3" aria-hidden="true" />
                        </button>
                        <div className="reveal" data-open={open}>
                          <div>
                            <p className="mb-2 ml-6 whitespace-pre-line border-l-2 border-line pl-3 text-[13.5px] leading-relaxed text-ink-2">
                              {reflow(e?.text) || "This is the part of the policy the answer relies on."}
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {staff && data.trace_id && (
              <section>
                <h3 className="mb-2 text-[13px] font-medium text-ink-3">Steps</h3>
                <TraceTimeline state={p.trace} data={data} onRetry={p.onRetryTrace} />
              </section>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
