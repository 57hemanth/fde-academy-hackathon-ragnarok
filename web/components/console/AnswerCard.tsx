"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  FileText,
  GitBranch,
  ShieldOff,
  Square,
  Volume2,
} from "lucide-react";
import type { AskResponse, Evidence } from "@/lib/api";
import { findEvidence, fmtValue, friendlySource, md, plain } from "@/lib/format";
import Worksheet from "./Worksheet";

export interface AnswerProps {
  n: number;
  data: AskResponse;
  staff: boolean;
  selected: boolean;
  speaking: boolean;
  canSpeak: boolean;
  onSelect: () => void;
  onWhy: () => void;
  onSpeak: () => void;
  onStopSpeak: () => void;
  onCite: (src: string) => void;
  suggestions: string[];
  onAsk: (q: string) => void;
}

const STALE = /supersed|expired|draft|withdrawn|lapsed|proposed|future|other_insurer/i;

export function EvidenceBlock({ ev, src, staff, highlight }: { ev?: Evidence; src: string; staff: boolean; highlight?: boolean }) {
  const label = staff ? ev?.cite || src : friendlySource(ev?.cite || src);
  return (
    <div
      data-cite={src}
      className={`rounded-lg border p-3 text-sm transition-colors duration-200 ${
        highlight ? "border-brand bg-brand-soft" : "border-line bg-surface-2"
      }`}
    >
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <strong className={`text-[13px] ${staff ? "font-mono font-medium" : "font-semibold"}`}>{label}</strong>
        {ev?.status && (
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              STALE.test(ev.status) ? "bg-amber-soft text-amber" : "bg-green-soft text-green"
            }`}
          >
            {ev.status.replace(/_/g, " ")}
          </span>
        )}
        {ev?.effective && <span className="text-[11px] text-ink-3">Effective {ev.effective}</span>}
      </div>
      <p className="whitespace-pre-line leading-relaxed text-ink-2">
        {ev?.text || (staff ? "No excerpt was returned for this source." : "This is the part of your policy the answer relies on.")}
      </p>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{children}</h3>;
}

export default function AnswerCard(p: AnswerProps) {
  const { data, staff } = p;
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const value = data.refused ? null : fmtValue(data.value, data.answer);
  const sources = data.sources || [];

  return (
    <article
      aria-label={`Answer ${p.n}`}
      onClick={(e) => {
        if (staff && !(e.target as HTMLElement).closest("button,input,label,a")) p.onSelect();
      }}
      className={`enter relative rounded-[var(--radius)] border bg-surface p-4 shadow-[0_1px_2px_rgba(16,36,58,0.06)] sm:p-5 ${
        data.refused ? "border-red/40" : p.selected && staff ? "border-brand ring-1 ring-brand" : "border-line"
      } ${p.speaking ? "ring-2 ring-brand/50" : ""}`}
    >
      <header className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ink-3">
        <span className="font-semibold text-ink-2">ClauseGuard</span>
        {data.refused && (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-soft px-2 py-0.5 font-medium text-red">
            <ShieldOff className="size-3.5" aria-hidden="true" /> Declined
          </span>
        )}
        {p.speaking && (
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 font-medium text-brand" aria-live="polite">
            <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className="speaking-bar w-[3px] rounded-sm bg-brand" style={{ height: "100%", animationDelay: `${i * 0.15}s` }} />
              ))}
            </span>
            Speaking
          </span>
        )}
        {staff && data.trace_id && <span className="ml-auto font-mono text-[11px]">trace {String(data.trace_id).slice(0, 12)}</span>}
      </header>

      {value && (
        <div className="mb-3 inline-flex max-w-full items-baseline gap-2 rounded-xl bg-brand px-3.5 py-2 text-brand-ink">
          <span className="text-[11px] font-medium uppercase tracking-wide opacity-80">{staff ? "Value" : "Answer"}</span>
          <span className="tabular truncate text-xl font-semibold tracking-tight sm:text-2xl" aria-label={`Key value: ${value}`}>
            {value}
          </span>
        </div>
      )}

      <div
        className={`prose-answer ${staff ? "text-[15px]" : "text-base sm:text-[17px]"}`}
        dangerouslySetInnerHTML={{ __html: md(data.answer || (data.refused ? "We can't answer this one." : "No answer text was returned.")) }}
      />

      {data.refused && (
        <div className="mt-4 rounded-lg border border-line bg-surface-2 p-3 text-sm text-ink-2">
          <p className="font-medium text-ink">Why this was declined</p>
          <p className="mt-1">
            {staff
              ? "This was held back to protect restricted or out-of-scope information. You can ask about policy clauses, claim amounts, garages, or claims your role can access."
              : "We kept this private to protect you and other customers. You can still ask about your own claim, what your policy covers, or how a payout is worked out."}
          </p>
          {p.suggestions.length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-ink-3">You could ask instead:</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {p.suggestions.slice(0, 2).map((q) => (
                  <button key={q} type="button" onClick={() => p.onAsk(q)} className="press btn min-h-10 text-left">
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!!data.flags?.length && (
        <>
          <SectionTitle>{staff ? "Data-quality flags" : "Please note"}</SectionTitle>
          <ul className="space-y-1.5">
            {data.flags.map((f, i) => (
              <li key={i} className="flex gap-2 rounded-lg border border-amber-line bg-amber-soft px-3 py-2 text-sm text-ink">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden="true" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {data.worksheet && (
        <>
          <SectionTitle>{staff ? "Assessment worksheet" : "How we worked it out"}</SectionTitle>
          <Worksheet ws={data.worksheet} staff={staff} />
        </>
      )}

      {!!data.next_steps?.length && (
        <>
          <SectionTitle>Next steps</SectionTitle>
          <ul className="space-y-1">
            {data.next_steps.map((s, i) => {
              const id = `ns-${p.n}-${i}`;
              return (
                <li key={i}>
                  <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
                    <input
                      id={id}
                      type="checkbox"
                      checked={!!done[i]}
                      onChange={() => setDone((d) => ({ ...d, [i]: !d[i] }))}
                      className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]"
                    />
                    <span className={done[i] ? "text-ink-3 line-through" : ""}>{s}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {sources.length > 0 && (
        <>
          <SectionTitle>{staff ? "Sources" : "Based on"}</SectionTitle>
          <div className="flex flex-wrap gap-1.5">
            {sources.map((src, i) => {
              const isOpen = !!open[i];
              return (
                <button
                  key={i}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`evi-${p.n}-${i}`}
                  onClick={() => {
                    setOpen((o) => ({ ...o, [i]: !o[i] }));
                    if (!isOpen) p.onCite(src);
                  }}
                  className={`press inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-left text-[13px] ${
                    isOpen ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface hover:border-brand/60"
                  } ${staff ? "font-mono text-[12px]" : "sm:min-h-10"}`}
                >
                  <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{staff ? src : friendlySource(src)}</span>
                  <ChevronDown className="chev size-3.5 shrink-0 opacity-60" aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <div className="mt-2 space-y-2">
            {sources.map((src, i) => (
              <div key={i} id={`evi-${p.n}-${i}`} className="reveal" data-open={!!open[i]}>
                <div>{open[i] && <EvidenceBlock ev={findEvidence(data, src)} src={src} staff={staff} />}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <footer className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
        {p.canSpeak &&
          (p.speaking ? (
            <button type="button" onClick={p.onStopSpeak} className="press btn">
              <Square className="size-4" aria-hidden="true" /> Stop reading
            </button>
          ) : (
            <button type="button" onClick={p.onSpeak} className="press btn">
              <Volume2 className="size-4" aria-hidden="true" /> Read aloud
            </button>
          ))}
        {staff && (
          <>
            <button
              type="button"
              className="press btn"
              onClick={() =>
                navigator.clipboard?.writeText(plain(data.answer)).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                })
              }
            >
              {copied ? <Check className="size-4 text-green" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button type="button" className="press btn" onClick={p.onWhy}>
              <GitBranch className="size-4" aria-hidden="true" /> Why this answer
            </button>
          </>
        )}
      </footer>
    </article>
  );
}
