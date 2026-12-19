"use client";

import { Brain, RefreshCw, Shield, Wrench } from "lucide-react";
import type { Trace } from "@/lib/api";
import { isNum } from "@/lib/format";

const TYPE_STYLE: Record<string, { dot: string; label: string; Icon: typeof Brain }> = {
  llm: { dot: "bg-violet text-white", label: "Model", Icon: Brain },
  tool: { dot: "bg-brand text-brand-ink", label: "Tool", Icon: Wrench },
  guard: { dot: "bg-amber text-white", label: "Guard", Icon: Shield },
};

export type TraceState = { status: "idle" | "loading" | "error" | "done"; trace?: Trace; error?: string };

export default function TraceTimeline({ state, hasTrace, onRetry }: { state: TraceState; hasTrace: boolean; onRetry: () => void }) {
  if (!hasTrace) return <p className="text-sm text-ink-3">No trace is available for this answer.</p>;
  if (state.status === "loading" || state.status === "idle")
    return (
      <div className="space-y-2" role="status" aria-label="Loading trace">
        {[0, 1, 2].map((i) => (
          <div key={i} className="shimmer h-10 rounded-lg" />
        ))}
      </div>
    );
  if (state.status === "error")
    return (
      <div className="text-sm text-ink-2">
        <p>Couldn&apos;t load the trace ({state.error}).</p>
        <button type="button" className="press btn mt-2" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden="true" /> Retry
        </button>
      </div>
    );
  const t = state.trace!;
  const steps = Array.isArray(t.steps) ? t.steps : [];
  const total = isNum(t.latency_ms) ? t.latency_ms : steps.reduce((a, s) => a + (isNum(s.ms) ? s.ms : 0), 0);
  const tokIn = steps.reduce((a, s) => a + (isNum(s.tokens_in) ? s.tokens_in : 0), 0);
  const tokOut = steps.reduce((a, s) => a + (isNum(s.tokens_out) ? s.tokens_out : 0), 0);
  const counts = steps.reduce<Record<string, number>>((a, s) => ((a[s.type || "other"] = (a[s.type || "other"] || 0) + 1), a), {});
  return (
    <div className="enter">
      <dl className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-surface-2 px-2 py-1.5">
          <dt className="text-[10px] uppercase tracking-wide text-ink-3">Total</dt>
          <dd className="tabular text-sm font-semibold">{(total / 1000).toFixed(1)} s</dd>
        </div>
        <div className="rounded-lg bg-surface-2 px-2 py-1.5">
          <dt className="text-[10px] uppercase tracking-wide text-ink-3">Steps</dt>
          <dd className="tabular text-sm font-semibold">
            {steps.length}
            <span className="ml-1 text-[11px] font-normal text-ink-3">
              {counts.tool ? `${counts.tool} tool` : ""}
              {counts.guard ? ` · ${counts.guard} guard` : ""}
            </span>
          </dd>
        </div>
        <div className="rounded-lg bg-surface-2 px-2 py-1.5">
          <dt className="text-[10px] uppercase tracking-wide text-ink-3">Tokens</dt>
          <dd className="tabular text-sm font-semibold">{tokIn || tokOut ? `${tokIn.toLocaleString("en-IN")} / ${tokOut.toLocaleString("en-IN")}` : "—"}</dd>
        </div>
      </dl>
      <ol className="relative space-y-3 border-l border-line pl-5">
        {steps.map((s, i) => {
          const st = TYPE_STYLE[s.type || ""] || { dot: "bg-ink-3 text-white", label: s.type || "Step", Icon: Wrench };
          const pct = total > 0 && isNum(s.ms) ? Math.max(2, Math.round((s.ms / total) * 100)) : 0;
          return (
            <li key={i} className="relative">
              <span className={`absolute -left-[31px] top-0 grid size-5 place-items-center rounded-full ring-4 ring-surface ${st.dot}`} aria-hidden="true">
                <st.Icon className="size-3" />
              </span>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-3">{st.label}</span>
                <span className="min-w-0 break-all font-mono text-[12px] font-medium">{s.type === "llm" ? (s.name || "").split("/").pop() : s.name}</span>
                {isNum(s.ms) && <span className="tabular ml-auto text-[11px] text-ink-3">{s.ms.toLocaleString("en-IN")} ms</span>}
              </div>
              {pct > 0 && (
                <div className="mt-1 h-1 overflow-hidden rounded bg-surface-2" aria-hidden="true">
                  <div className={`h-full rounded ${s.type === "llm" ? "bg-violet/60" : s.type === "guard" ? "bg-amber/70" : "bg-brand/70"}`} style={{ width: `${pct}%` }} />
                </div>
              )}
              {s.summary && <p className="mt-1 text-[13px] text-ink-2">{s.summary}</p>}
              {s.args && Object.keys(s.args).length > 0 && (
                <pre className="mt-1 overflow-x-auto rounded-md bg-surface-2 px-2 py-1 font-mono text-[11px] text-ink-2">{JSON.stringify(s.args)}</pre>
              )}
              {(isNum(s.tokens_in) || isNum(s.tokens_out)) && (
                <p className="tabular mt-0.5 text-[11px] text-ink-3">
                  {s.tokens_in ?? 0} in · {s.tokens_out ?? 0} out tokens
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {t.prompt_version && <p className="mt-3 text-[11px] text-ink-3">Prompt version {String(t.prompt_version)}</p>}
    </div>
  );
}
