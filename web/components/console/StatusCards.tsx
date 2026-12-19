"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Check, Clock, RefreshCw, WifiOff } from "lucide-react";

// Stages follow the order the service works in; timings are typical, not streamed.
const STAGES = [
  { label: "Checking access", at: 0 },
  { label: "Planning", at: 1.5 },
  { label: "Reading the policy documents", at: 4 },
  { label: "Calculating", at: 11 },
  { label: "Verifying figures", at: 19 },
];

export function LoadingCard({ startedAt, onCancel }: { startedAt: number; onCancel: () => void }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSecs((Date.now() - startedAt) / 1000), 250);
    return () => clearInterval(t);
  }, [startedAt]);
  const stage = STAGES.reduce((acc, s, i) => (secs >= s.at ? i : acc), 0);
  return (
    <div className="enter rounded-lg border border-line bg-surface p-5 shadow-card" role="status" aria-live="polite" aria-label={STAGES[stage].label}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 space-y-2.5" aria-hidden="true">
          <div className="skeleton h-7 w-40 rounded" />
          <div className="skeleton h-3.5 w-3/4 rounded" />
        </div>
        <button type="button" onClick={onCancel} className="press btn btn-ghost h-8 self-start">
          Cancel
        </button>
      </div>
      <ol className="mt-5 space-y-1.5 border-t border-line pt-4">
        {STAGES.map((s, i) => {
          const done = i < stage;
          const cur = i === stage;
          return (
            <li key={s.label} className={`flex items-center gap-2.5 text-[13px] ${cur ? "text-ink" : done ? "text-ink-2" : "text-ink-3/70"}`}>
              <span className="grid size-4 place-items-center" aria-hidden="true">
                {done ? (
                  <Check className="size-3.5 text-accent" />
                ) : cur ? (
                  <span className="size-3 animate-spin rounded-full border-[1.5px] border-accent/25 border-t-accent motion-reduce:animate-none" />
                ) : (
                  <span className="size-1.5 rounded-full bg-line-strong" />
                )}
              </span>
              {s.label}
              {cur && <span className="tabular ml-auto text-[12px] text-ink-3">{Math.floor(secs)}s</span>}
            </li>
          );
        })}
      </ol>
      {secs > 20 && <p className="mt-3 text-[12px] text-ink-3">Worksheet answers usually take 20–40 seconds.</p>}
    </div>
  );
}

export function ErrorCard({ kind, message, onRetry }: { kind: "timeout" | "network" | "http"; message?: string; onRetry: () => void }) {
  const meta = {
    timeout: { Icon: Clock, title: "This took too long", text: "We stopped waiting after 90 seconds. Nothing on the claim was changed." },
    network: { Icon: WifiOff, title: "Can't reach ClauseGuard", text: "Check your connection, then try again." },
    http: { Icon: AlertCircle, title: "Something went wrong", text: message || "The service returned an error." },
  }[kind];
  return (
    <div role="alert" className="enter flex items-start gap-3 rounded-lg border border-line bg-surface p-4 shadow-card">
      <meta.Icon className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium">{meta.title}</p>
        <p className="mt-0.5 text-[13px] text-ink-2">{meta.text}</p>
      </div>
      <button type="button" className="press btn shrink-0" onClick={onRetry}>
        <RefreshCw className="size-3.5" aria-hidden="true" /> Retry
      </button>
    </div>
  );
}
