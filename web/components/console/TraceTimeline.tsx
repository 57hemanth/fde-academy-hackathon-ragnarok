"use client";

import { Calculator, Cpu, FileSearch, RefreshCw, Shield, ShieldCheck, Waypoints, Wrench } from "lucide-react";
import type { AskResponse, Trace, TraceStep } from "@/lib/api";

export type TraceState = { status: "idle" | "loading" | "error" | "done"; trace?: Trace; error?: string };

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return isFinite(n) ? n : null;
};

function describe(s: TraceStep): { title: string; kind: string; Icon: typeof Cpu; detail?: string } {
  const name = String(s.name || "");
  const summary = s.summary ? String(s.summary) : "";
  if (s.type === "guard") {
    if (/input/i.test(name)) return { title: "Input guard", kind: "Guard", Icon: Shield, detail: summary };
    if (/supervisor/i.test(name)) {
      let detail = summary;
      try {
        const plan = JSON.parse(summary) as { agent?: string; task?: string }[];
        detail = plan.map((p) => `${p.agent}: ${p.task}`).join("\n");
      } catch {}
      return { title: "Supervisor", kind: "Routing", Icon: Waypoints, detail };
    }
    if (/ground/i.test(name)) return { title: "Output guard", kind: "Figures check", Icon: ShieldCheck, detail: summary };
    return { title: name.replace(/_/g, " "), kind: "Guard", Icon: Shield, detail: summary };
  }
  if (s.type === "llm") return { title: "Model", kind: "Reasoning", Icon: Cpu, detail: summary.replace(/^tool calls:/i, "Requested:") };
  const Icon = /calc|payable|deprec/i.test(name) ? Calculator : /search|retriev|clause|doc/i.test(name) ? FileSearch : Wrench;
  const agent = s.agent ? String(s.agent) : "";
  return { title: name, kind: agent ? `Specialist · ${agent}` : "Tool", Icon, detail: summary };
}

export default function TraceTimeline({
  state,
  data,
  onRetry,
}: {
  state: TraceState;
  data: AskResponse;
  onRetry: () => void;
}) {
  if (!data.trace_id) return <p className="text-[13px] text-ink-3">No trace is available for this answer.</p>;
  if (state.status === "loading" || state.status === "idle")
    return (
      <div className="space-y-3" role="status" aria-label="Loading trace">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3">
            <div className="skeleton size-6 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <div className="skeleton h-3.5 w-1/2 rounded" />
              <div className="skeleton h-3 w-3/4 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  if (state.status === "error")
    return (
      <div className="text-[13px] text-ink-2">
        <p>Couldn&apos;t load the trace. {state.error}</p>
        <button type="button" className="press btn mt-2" onClick={onRetry}>
          <RefreshCw className="size-3.5" aria-hidden="true" /> Retry
        </button>
      </div>
    );

  const t = state.trace!;
  const steps = Array.isArray(t.steps) ? t.steps : [];
  const total = num(t.latency_ms) ?? steps.reduce((a, s) => a + (num(s.ms) ?? 0), 0);
  const tokens = steps.reduce((a, s) => a + (num(s.tokens_in) ?? 0) + (num(s.tokens_out) ?? 0), 0);
  const g = data.grounding;
  const gScore = g && typeof g.score === "number" ? Math.round(g.score * 100) : null;

  const stat = (k: string, v: string) => (
    <div className="px-3 py-2">
      <dt className="text-[11px] text-ink-3">{k}</dt>
      <dd className="tabular text-[14px] font-medium text-ink">{v}</dd>
    </div>
  );

  return (
    <div className="enter">
      <dl className="grid grid-cols-3 divide-x divide-line rounded-md border border-line">
        {stat("Latency", `${(total / 1000).toFixed(1)} s`)}
        {stat("Steps", String(steps.length))}
        {stat("Tokens", tokens ? tokens.toLocaleString("en-IN") : "—")}
      </dl>
      {gScore != null && (
        <p className={`mt-2 flex items-center gap-1.5 rounded-md px-3 py-2 text-[13px] ${g?.passed === false ? "bg-amber-soft text-amber" : "bg-green-soft text-green"}`}>
          <ShieldCheck className="size-4" aria-hidden="true" />
          Figures verified {gScore}%
          {typeof g?.checked === "number" && <span className="opacity-80">· {g.checked} checked</span>}
        </p>
      )}

      <ol className="mt-4">
        {steps.map((s, i) => {
          const d = describe(s);
          const ms = num(s.ms);
          const last = i === steps.length - 1;
          return (
            <li key={i} className="relative flex gap-3 pb-4">
              {!last && <span className="absolute bottom-0 left-[11.5px] top-7 w-px bg-line" aria-hidden="true" />}
              <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-2" aria-hidden="true">
                <d.Icon className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-[13px] font-medium text-ink">{d.title}</span>
                  <span className="tabular ml-auto shrink-0 text-[12px] text-ink-3">{ms != null ? `${ms.toLocaleString("en-IN")} ms` : ""}</span>
                </div>
                <p className="text-[12px] text-ink-3">{d.kind}</p>
                {d.detail && <p className="mt-1 whitespace-pre-line break-words text-[12px] leading-relaxed text-ink-2">{d.detail}</p>}
                {s.args && typeof s.args === "object" && Object.keys(s.args).length > 0 && (
                  <code className="mt-1 block truncate rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ink-2">{JSON.stringify(s.args)}</code>
                )}
                {typeof s.args === "string" && <code className="mt-1 block truncate rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ink-2">{s.args}</code>}
              </div>
            </li>
          );
        })}
      </ol>
      {t.prompt_version && <p className="text-[11px] text-ink-3">Prompt version {String(t.prompt_version)}</p>}
    </div>
  );
}
