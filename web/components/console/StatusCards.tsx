"use client";

import { useEffect, useState } from "react";
import { RefreshCw, WifiOff, Clock, AlertCircle } from "lucide-react";

const STAGES = [
  "Checking who you are…",
  "Searching the policy documents…",
  "Reading the claim record…",
  "Working out the amount…",
  "Checking the answer against the clause…",
  "Almost there…",
];

export function LoadingCard({ startedAt }: { startedAt: number }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSecs(Math.floor((Date.now() - startedAt) / 1000)), 500);
    return () => clearInterval(t);
  }, [startedAt]);
  const stage = Math.min(STAGES.length - 1, Math.floor(secs / 5));
  return (
    <div className="enter rounded-[var(--radius)] border border-line bg-surface p-4 sm:p-5" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="relative grid size-8 shrink-0 place-items-center" aria-hidden="true">
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-brand/20 border-t-brand motion-reduce:animate-none" />
        </span>
        <div className="min-w-0 flex-1">
          <p key={stage} className="enter text-sm font-medium">{STAGES[stage]}</p>
          <p className="tabular text-xs text-ink-3">
            {secs}s{secs >= 10 ? " · detailed answers can take up to 40 seconds" : ""}
          </p>
        </div>
      </div>
      <ol className="mt-3 flex gap-1" aria-hidden="true">
        {STAGES.slice(0, 5).map((_, i) => (
          <li
            key={i}
            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= stage ? "bg-brand" : "bg-surface-2"}`}
          />
        ))}
      </ol>
      <div className="mt-4 space-y-2" aria-hidden="true">
        <div className="shimmer h-3 w-3/4 rounded" />
        <div className="shimmer h-3 w-full rounded" />
        <div className="shimmer h-3 w-2/3 rounded" />
      </div>
    </div>
  );
}

export function ErrorCard({ kind, message, onRetry }: { kind: "timeout" | "network" | "http"; message?: string; onRetry: () => void }) {
  const meta = {
    timeout: {
      Icon: Clock,
      title: "Timed out",
      text: "This took longer than 90 seconds, so we stopped waiting. Nothing was changed on the claim.",
    },
    network: {
      Icon: WifiOff,
      title: "Can't connect",
      text: "We couldn't reach ClauseGuard. Check your connection or that the service is running, then try again.",
    },
    http: { Icon: AlertCircle, title: "Something went wrong", text: `The service returned an error. ${message || ""}` },
  }[kind];
  return (
    <div role="alert" className="enter rounded-[var(--radius)] border border-amber-line bg-amber-soft p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <meta.Icon className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold">{meta.title}</p>
          <p className="mt-1 text-sm text-ink-2">{meta.text}</p>
          <p className="mt-1 text-xs text-ink-3">No answer was shown, so nothing here is guessed.</p>
          <button type="button" className="press btn btn-primary mt-3" onClick={onRetry}>
            <RefreshCw className="size-4" aria-hidden="true" /> Try again
          </button>
        </div>
      </div>
    </div>
  );
}
