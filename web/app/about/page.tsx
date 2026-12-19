import type { Metadata } from "next";
import { ArrowDown, ArrowRight, FileSearch, ShieldCheck, ShieldAlert, Workflow } from "lucide-react";

export const metadata: Metadata = { title: "How it works · ClauseGuard" };

const STAGES = [
  {
    Icon: ShieldAlert,
    title: "Input guard",
    body: "Confirms who is asking and what their role may see. Blocks requests for other customers' data and prompt tricks before anything is searched.",
  },
  {
    Icon: Workflow,
    title: "Agent",
    body: "Plans the answer, chooses which skills to call, and keeps follow-ups in the same conversation.",
  },
  {
    Icon: FileSearch,
    title: "Skills",
    body: "Search in-force wording, read the claim record, calculate depreciation and deductibles, check garages and approval authority.",
  },
  {
    Icon: ShieldCheck,
    title: "Output guard",
    body: "Every amount must trace to a clause. Contact details are masked; unsupported claims are declined, never guessed.",
  },
];

export default function About() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">How ClauseGuard answers</h1>
      <p className="mt-2 max-w-2xl text-ink-2">
        Each question passes through four stages. The steps for any staff answer can be opened with &ldquo;Why this answer&rdquo; in the console.
      </p>
      <ol className="mt-8 grid gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:items-stretch">
        {STAGES.map((s, i) => (
          <li key={s.title} className="contents">
            <div className="enter rounded-xl border border-line bg-surface p-4" style={{ animationDelay: `${i * 60}ms` }}>
              <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand" aria-hidden="true">
                <s.Icon className="size-5" />
              </span>
              <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-ink-3">Step {i + 1}</p>
              <h2 className="font-semibold">{s.title}</h2>
              <p className="mt-1 text-sm text-ink-2">{s.body}</p>
            </div>
            {i < STAGES.length - 1 && (
              <span className="grid place-items-center text-ink-3" aria-hidden="true">
                <ArrowRight className="hidden size-5 lg:block" />
                <ArrowDown className="size-5 lg:hidden" />
              </span>
            )}
          </li>
        ))}
      </ol>
      <section className="mt-10 grid gap-3 sm:grid-cols-3">
        {[
          ["Version aware", "Superseded, withdrawn, draft and other-insurer documents are kept out of answers. See Document health."],
          ["Role aware", "Customers see their own claims in plain words; staff see worksheets, flags and traces; managers see restricted notes."],
          ["Voice ready", "Ask by voice in English or Hinglish and hear the answer read back, with sources still on screen."],
        ].map(([t, b]) => (
          <div key={t} className="rounded-xl border border-line bg-surface p-4">
            <h2 className="font-semibold">{t}</h2>
            <p className="mt-1 text-sm text-ink-2">{b}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
