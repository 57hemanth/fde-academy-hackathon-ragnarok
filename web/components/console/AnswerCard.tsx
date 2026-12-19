"use client";

import { useState } from "react";
import { AlertTriangle, ArrowUpRight, Check, ChevronDown, Copy, GitBranch, Lock, Square, Volume2 } from "lucide-react";
import type { AskResponse, Evidence } from "@/lib/api";
import { findEvidence, fmtDate, fmtValue, friendlySource, md, plain, reflow, splitAnswer, withCitations } from "@/lib/format";
import Worksheet from "./Worksheet";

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

function Section({ title, count, children, defaultOpen = true }: { title: string; count?: number; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-t border-line">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="press flex h-11 w-full items-center gap-2 px-5 text-left text-[13px] font-medium text-ink hover:bg-surface-2"
      >
        {title}
        {count != null && <span className="tabular text-[12px] font-normal text-ink-3">{count}</span>}
        <ChevronDown className="chev ml-auto size-4 text-ink-3" aria-hidden="true" />
      </button>
      <div className="reveal" data-open={open}>
        <div>
          <div className="px-5 pb-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

export interface AnswerProps {
  question: string;
  asker: string;
  askedAt: number;
  fromVoice: boolean;
  data: AskResponse;
  staff: boolean;
  selected: boolean;
  speaking: boolean;
  canSpeak: boolean;
  activeCite: number | null;
  onSelect: () => void;
  onTrace: () => void;
  onSpeak: () => void;
  onStopSpeak: () => void;
  onCite: (i: number) => void;
  helpItems: { title: string; q: string }[];
  onFill: (q: string) => void;
}

const time = (t: number) => new Date(t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function primaryEvidence(data: AskResponse): Evidence | undefined {
  const ev = data.evidence || [];
  return ev.find((e) => e.status && STALE.test(e.status)) || ev.find((e) => /wording/i.test(e.cite) && e.status) || ev.find((e) => e.status);
}

export default function AnswerCard(p: AnswerProps) {
  const { data, staff } = p;
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [openNote, setOpenNote] = useState<number | null>(null);
  const sources = data.sources || [];

  const header = (
    <header className="flex items-baseline gap-2 px-5 pt-4 text-[12px] text-ink-3">
      <span className="min-w-0 flex-1">
        <span className="font-medium text-ink-2">{p.asker}</span> asked{p.fromVoice ? " by voice" : ""}
        <span className="mx-1.5" aria-hidden="true">·</span>
        {time(p.askedAt)}
        <span className="mt-1 block text-[13px] leading-snug text-ink">{p.question}</span>
      </span>
      {p.speaking && (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-accent" aria-live="polite">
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

  const actions = (
    <div className="flex items-center gap-1 border-t border-line px-3 py-1.5">
      {p.canSpeak &&
        (p.speaking ? (
          <button type="button" onClick={p.onStopSpeak} className="press btn btn-ghost h-8 px-2">
            <Square className="size-3.5" aria-hidden="true" /> Stop
          </button>
        ) : (
          <button type="button" onClick={p.onSpeak} className="press btn btn-ghost h-8 px-2">
            <Volume2 className="size-3.5" aria-hidden="true" /> Read aloud
          </button>
        ))}
      <button
        type="button"
        className="press btn btn-ghost h-8 px-2"
        onClick={() =>
          navigator.clipboard?.writeText(plain(data.answer)).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
        }
      >
        {copied ? <Check className="size-3.5 text-green" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
        {copied ? "Copied" : "Copy"}
      </button>
      {staff && data.trace_id && (
        <button type="button" className="press btn btn-ghost ml-auto h-8 px-2" onClick={p.onTrace}>
          <GitBranch className="size-3.5" aria-hidden="true" /> Trace
          <span className="font-mono text-[11px] text-ink-3">{String(data.trace_id).slice(0, 8)}</span>
        </button>
      )}
    </div>
  );

  /* ---------- Declined: calm, neutral ---------- */
  if (data.refused) {
    return (
      <article aria-label="Declined answer" className="enter overflow-hidden rounded-lg border border-line bg-surface shadow-card">
        {header}
        <div className="flex gap-3 px-5 pb-4 pt-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 text-ink-2" aria-hidden="true">
            <Lock className="size-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold tracking-[-0.01em]">{staff ? "Not available for your role" : "I can't share that"}</h3>
            <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{plain(data.answer) || "This information is restricted."}</p>
          </div>
        </div>
        {p.helpItems.length > 0 && (
          <div className="border-t border-line px-5 py-3">
            <p className="mb-1 text-[12px] font-medium text-ink-3">What I can help with</p>
            <ul>
              {p.helpItems.slice(0, 3).map((h) => (
                <li key={h.q}>
                  <button
                    type="button"
                    onClick={() => p.onFill(h.q)}
                    className="press group -mx-2 flex min-h-10 w-[calc(100%+16px)] items-center gap-2 rounded-md px-2 text-left text-[13px] text-ink-2 hover:bg-surface-2 hover:text-ink"
                  >
                    <span className="min-w-0 flex-1 py-2">{h.title}</span>
                    <ArrowUpRight className="size-3.5 text-ink-3 transition-transform duration-150 group-hover:translate-x-px group-hover:-translate-y-px" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {actions}
      </article>
    );
  }

  const value = fmtValue(data.value, data.answer);
  const { verdict, body } = splitAnswer(data.answer || "No answer text was returned.");
  const bodyHtml = withCitations(md(body), sources);
  const verdictHtml = verdict ? withCitations(md(verdict), sources) : "";
  const ev = primaryEvidence(data);
  const g = data.grounding;
  const gScore = g && typeof g.score === "number" ? Math.round(g.score * 100) : null;

  const onProseClick = (e: React.MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-cite]");
    if (!b) return;
    const i = Number(b.dataset.cite);
    if (staff) p.onCite(i);
    else setOpenNote(i);
  };

  return (
    <article
      aria-label="Answer"
      onClick={(e) => {
        if (staff && !(e.target as HTMLElement).closest("button,input,label,a,table")) p.onSelect();
      }}
      className={`enter overflow-hidden rounded-lg border bg-surface shadow-card transition-[border-color,box-shadow] duration-200 ${
        p.selected && staff ? "border-line-strong ring-1 ring-line-strong" : "border-line"
      }`}
    >
      {header}

      <div className="px-5 pb-5 pt-4">
        {value && (
          <p className="tabular text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink" aria-label={`Answer: ${value}`}>
            {value}
          </p>
        )}
        {verdict && (
          <div
            className={`prose-answer ${value ? "mt-1" : ""} text-[15px] font-medium !text-ink [&_*]:!text-ink`}
            onClick={onProseClick}
            dangerouslySetInnerHTML={{ __html: verdictHtml }}
          />
        )}
        {(ev?.status || gScore != null) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {ev?.status && <StatusChip status={ev.status} effective={ev.effective} />}
            {staff && gScore != null && (
              <span className={`chip ${g?.passed === false ? "border-amber-line bg-amber-soft text-amber" : ""}`}>
                <Check className="size-3" aria-hidden="true" />
                Figures verified {gScore}%
              </span>
            )}
          </div>
        )}
        <div
          className={`prose-answer mt-4 ${staff ? "text-[14px]" : "text-[15px]"}`}
          onClick={onProseClick}
          dangerouslySetInnerHTML={{ __html: bodyHtml }}
        />
      </div>

      {!!data.flags?.length && (
        <div className="mx-5 mb-4 rounded-md border border-amber-line bg-amber-soft px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-amber">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            {staff ? `Flags · ${data.flags.length}` : "Please note"}
          </p>
          <ul className="mt-1 space-y-0.5 text-[13px] text-ink">
            {data.flags.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {data.worksheet && (
        <Section title={staff ? "Assessment worksheet" : "How we worked it out"} defaultOpen={staff}>
          <Worksheet ws={data.worksheet} staff={staff} />
        </Section>
      )}

      {!!data.next_steps?.length && (
        <Section title="Next steps" count={data.next_steps.length}>
          <ul className="-mx-2 space-y-px">
            {data.next_steps.map((s, i) => (
              <li key={i}>
                <label className="flex min-h-9 cursor-pointer items-start gap-2.5 rounded-md px-2 py-2 text-[13px] hover:bg-surface-2">
                  <input
                    type="checkbox"
                    checked={!!done[i]}
                    onChange={() => setDone((d) => ({ ...d, [i]: !d[i] }))}
                    className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]"
                  />
                  <span className={done[i] ? "text-ink-3 line-through" : "text-ink"}>{s}</span>
                </label>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!staff && sources.length > 0 && (
        <section className="border-t border-line px-5 py-3" aria-label="Sources">
          <p className="mb-1 text-[12px] font-medium text-ink-3">Based on</p>
          <ol className="space-y-0.5">
            {sources.map((s, i) => {
              const e = findEvidence(data, s);
              const open = openNote === i;
              return (
                <li key={i}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenNote(open ? null : i)}
                    className="press -mx-2 flex min-h-9 w-[calc(100%+16px)] items-center gap-2 rounded-md px-2 text-left text-[13px] text-ink-2 hover:bg-surface-2"
                  >
                    <span className="tabular w-4 text-[12px] text-ink-3">{i + 1}.</span>
                    <span className="min-w-0 flex-1">{friendlySource(s)}</span>
                    <ChevronDown className="chev size-3.5 text-ink-3" aria-hidden="true" />
                  </button>
                  <div className="reveal" data-open={open}>
                    <div>
                      <p className="mb-2 ml-6 whitespace-pre-line border-l-2 border-line pl-3 text-[13px] leading-relaxed text-ink-2">
                        {reflow(e?.text) || "This is the part of your policy the answer relies on."}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {actions}
    </article>
  );
}
