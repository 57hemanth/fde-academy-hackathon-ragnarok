import type { Metadata } from "next";
import { ArrowDown, ArrowRight, Calculator, Database, FileSearch, Layers, Network, ScanText, Shield, ShieldCheck, Waypoints, Combine, Search } from "lucide-react";

export const metadata: Metadata = { title: "How it works · ClauseGuard" };

type Node = { Icon: typeof Shield; title: string; body: string };

function Card({ n, step, wide = false }: { n: Node; step?: string; wide?: boolean }) {
  return (
    <div className={`rounded-lg border border-line bg-surface p-4 shadow-card ${wide ? "" : "h-full"}`}>
      <div className="flex items-center gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-md border border-line text-ink-2" aria-hidden="true">
          <n.Icon className="size-4" />
        </span>
        <h3 className="text-[14px] font-medium">{n.title}</h3>
        {step && <span className="tabular ml-auto text-[12px] text-ink-3">{step}</span>}
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{n.body}</p>
    </div>
  );
}

function Arrow() {
  return (
    <span className="grid place-items-center py-1 text-ink-3 lg:px-1 lg:py-0" aria-hidden="true">
      <ArrowRight className="hidden size-4 lg:block" />
      <ArrowDown className="size-4 lg:hidden" />
    </span>
  );
}

const SPECIALISTS: Node[] = [
  { Icon: FileSearch, title: "Documents", body: "Searches in-force wording, circulars and SOPs; never superseded or draft text." },
  { Icon: Database, title: "Claim file", body: "Reads the claim, policy and garage records the asker is allowed to see." },
  { Icon: Calculator, title: "Calculations", body: "Depreciation, deductibles and limits worked out in code, row by row." },
];

const INGEST: Node[] = [
  { Icon: ScanText, title: "Ingestion", body: "PDF, Word, scans (OCR), sheets and audio transcripts, each with a legibility score." },
  { Icon: Layers, title: "Registry", body: "Version, effective dates, status and access rules for every document." },
  { Icon: Search, title: "Clause chunks", body: "Split on clause boundaries so every passage keeps its clause number." },
  { Icon: Network, title: "Evidence graph", body: "Links clauses that amend, withdraw or replace each other." },
  { Icon: Combine, title: "Hybrid retrieval", body: "Keyword and semantic search, filtered to what is in force for that policy date." },
];

export default function About() {
  return (
    <main className="min-h-0 flex-1 overflow-y-auto scroll-thin">
      <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6 sm:py-8">
        <h1 className="text-[20px] font-semibold tracking-[-0.01em]">How it works</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-ink-2">
          Every question runs through the same pipeline. Staff can open the steps behind any answer from the Trace tab.
        </p>

        <h2 className="mb-3 mt-8 text-[13px] font-medium text-ink-3">Answering a question</h2>
        <div className="grid items-stretch lg:grid-cols-[1fr_auto_1fr_auto_1.6fr_auto_1fr_auto_1fr]">
          <Card step="1" n={{ Icon: Shield, title: "Input guard", body: "Confirms who is asking and what their role may see. Blocks other customers' data and prompt tricks." }} />
          <Arrow />
          <Card step="2" n={{ Icon: Waypoints, title: "Supervisor", body: "Plans the answer and routes it to the right specialists." }} />
          <Arrow />
          <div className="rounded-lg border border-dashed border-line-strong p-2">
            <p className="px-1 pb-1.5 text-[12px] font-medium text-ink-3">3 · Specialists</p>
            <div className="space-y-2">
              {SPECIALISTS.map((s) => (
                <div key={s.title} className="rounded-md border border-line bg-surface px-3 py-2">
                  <p className="flex items-center gap-2 text-[13px] font-medium">
                    <s.Icon className="size-3.5 text-ink-3" aria-hidden="true" /> {s.title}
                  </p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
          <Arrow />
          <Card step="4" n={{ Icon: Combine, title: "Synthesiser", body: "Writes one answer with the value, worksheet, flags, next steps and the clauses it relies on." }} />
          <Arrow />
          <Card step="5" n={{ Icon: ShieldCheck, title: "Output guard", body: "Every figure must appear in a tool result. Contact details are masked; unsupported answers are declined." }} />
        </div>

        <h2 className="mb-3 mt-10 text-[13px] font-medium text-ink-3">Preparing the documents</h2>
        <div className="grid items-stretch lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr_auto_1fr]">
          {INGEST.map((n, i) => (
            <div key={n.title} className="contents">
              <Card n={n} />
              {i < INGEST.length - 1 && <Arrow />}
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
          {[
            ["Version aware", "Superseded, withdrawn, draft and other-insurer documents never feed an answer. See Documents."],
            ["Role aware", "Customers see their own claims in plain words. Staff see worksheets, flags and traces. Managers see restricted notes."],
            ["Voice ready", "Ask by voice in English or Hinglish and hear the answer read back, with sources still on screen."],
          ].map(([t, b]) => (
            <div key={t} className="bg-surface p-4">
              <h3 className="text-[14px] font-medium">{t}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{b}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
