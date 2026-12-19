"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Clock, RefreshCw, WifiOff } from "lucide-react";

// Stages follow the order the service works in; timings are typical, not streamed.
const STAGES = [
  { label: "Checking who is asking", at: 0 },
  { label: "Planning the answer", at: 1.5 },
  { label: "Reading the policy wording", at: 4 },
  { label: "Calculating", at: 11 },
  { label: "Checking the figures", at: 19 },
];

export function LoadingCard({ startedAt, onCancel }: { startedAt: number; onCancel: () => void }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSecs((Date.now() - startedAt) / 1000), 250);
    return () => clearInterval(t);
  }, [startedAt]);
  const stage = STAGES.reduce((acc, s, i) => (secs >= s.at ? i : acc), 0);
  return (
    <div className="enter flex min-h-14 items-center gap-3 rounded-xl border border-line bg-surface px-4 shadow-card" role="status" aria-live="polite">
      <span className="size-3.5 shrink-0 animate-spin rounded-full border-[1.5px] border-ink/20 border-t-ink motion-reduce:animate-none" aria-hidden="true" />
      <span key={stage} className="fade min-w-0 flex-1 truncate text-[15px] text-ink">
        {STAGES[stage].label}…
      </span>
      <span className="tabular shrink-0 text-[13px] text-ink-3">{Math.floor(secs)} s</span>
      <button type="button" onClick={onCancel} className="press btn btn-ghost h-8 shrink-0">
        Cancel
      </button>
    </div>
  );
}

export function ErrorCard({ kind, message, onRetry }: { kind: "timeout" | "network" | "http"; message?: string; onRetry: () => void }) {
  const meta = {
    timeout: { Icon: Clock, title: "This took too long", text: "We stopped waiting after 90 seconds. Nothing on the claim was changed." },
    network: { Icon: WifiOff, title: "Can't reach Compass", text: "Check your connection, then try again." },
    http: { Icon: AlertCircle, title: "Something went wrong", text: message || "The service returned an error." },
  }[kind];
  return (
    <div role="alert" className="enter flex items-start gap-3 rounded-xl border border-line bg-surface p-4 shadow-card">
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
