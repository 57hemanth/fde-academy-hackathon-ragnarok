"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, X } from "lucide-react";
import type { AskResponse } from "@/lib/api";
import { findEvidence, reflow, sourceDoc, sourceFragment } from "@/lib/format";
import { StatusChip } from "./AnswerCard";
import TraceTimeline, { type TraceState } from "./TraceTimeline";

export type InspectorTab = "sources" | "trace";

function SourceRow({ n, src, data, open, onToggle }: { n: number; src: string; data: AskResponse; open: boolean; onToggle: () => void }) {
  const ev = findEvidence(data, src);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (open) ref.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [open]);
  const frag = sourceFragment(src);
  return (
    <li ref={ref} className={`rounded-md border transition-colors duration-200 ${open ? "border-line-strong bg-surface" : "border-transparent"}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="press flex min-h-11 w-full items-start gap-2.5 rounded-md px-2 py-2 text-left hover:bg-surface-2"
      >
        <span className="tabular mt-px grid h-5 min-w-5 place-items-center rounded bg-accent-soft px-1 text-[11px] font-semibold text-accent">{n}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium leading-snug text-ink">{frag ? frag.replace(/^./, (c) => c.toUpperCase()) : sourceDoc(src)}</span>
          <span className="block truncate text-[12px] text-ink-3" title={src}>
            {sourceDoc(src)}
          </span>
        </span>
        <ChevronDown className="chev mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden="true" />
      </button>
      <div className="reveal" data-open={open}>
        <div>
          <div className="px-2 pb-3 pl-[38px]">
            {(ev?.status || ev?.effective) && (
              <div className="mb-2">
                <StatusChip status={ev?.status || "reference"} effective={ev?.effective} />
              </div>
            )}
            <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink-2">{reflow(ev?.text) || "No excerpt was returned for this source."}</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink-3">{src}</code>
              <button
                type="button"
                className="press btn btn-ghost h-7 px-2 text-[12px]"
                onClick={() =>
                  navigator.clipboard?.writeText(`${src}\n${ev?.text || ""}`.trim()).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  })
                }
              >
                {copied ? <Check className="size-3.5 text-green" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

export default function Inspector({
  data,
  tab,
  setTab,
  openCite,
  setOpenCite,
  trace,
  onRetryTrace,
  onClose,
}: {
  data: AskResponse | null;
  tab: InspectorTab;
  setTab: (t: InspectorTab) => void;
  openCite: number | null;
  setOpenCite: (i: number | null) => void;
  trace: TraceState;
  onRetryTrace: () => void;
  onClose?: () => void;
}) {
  const sources = data?.sources || [];
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line px-3" role="tablist" aria-label="Inspector">
        {(["sources", "trace"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`press relative h-12 px-2 text-[13px] font-medium ${tab === t ? "text-ink" : "text-ink-3 hover:text-ink"}`}
          >
            {t === "sources" ? "Sources" : "Trace"}
            {t === "sources" && sources.length > 0 && <span className="tabular ml-1.5 text-[12px] font-normal text-ink-3">{sources.length}</span>}
            <span
              className={`absolute inset-x-2 bottom-[-1px] h-[2px] rounded-full bg-ink transition-opacity duration-200 ${tab === t ? "opacity-100" : "opacity-0"}`}
              aria-hidden="true"
            />
          </button>
        ))}
        {onClose && (
          <button type="button" className="icon-btn ml-auto size-10" onClick={onClose} aria-label="Close inspector">
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3 scroll-thin" role="tabpanel">
        {!data ? (
          <div className="px-2 py-6">
            <p className="text-[13px] font-medium text-ink">Nothing selected</p>
            <p className="mt-1 text-[13px] text-ink-3">The clauses behind an answer, and the steps taken to reach it, show here.</p>
          </div>
        ) : tab === "sources" ? (
          sources.length === 0 ? (
            <p className="px-2 py-4 text-[13px] text-ink-3">No sources were cited for this answer.</p>
          ) : (
            <ol className="space-y-1">
              {sources.map((s, i) => (
                <SourceRow key={i} n={i + 1} src={s} data={data} open={openCite === i} onToggle={() => setOpenCite(openCite === i ? null : i)} />
              ))}
            </ol>
          )
        ) : (
          <div className="px-1 pt-1">
            <TraceTimeline state={trace} data={data} onRetry={onRetryTrace} />
          </div>
        )}
      </div>
    </div>
  );
}
