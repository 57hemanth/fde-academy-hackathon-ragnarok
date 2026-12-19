import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Calculator,
  Check,
  Combine,
  Database,
  FileSearch,
  GitBranch,
  Layers,
  Lock,
  Network,
  ScanText,
  Search,
  Shield,
  ShieldCheck,
  UserCog,
  UserRound,
  Users,
  Waypoints,
} from "lucide-react";
import { Logo, Mark } from "@/components/brand/Logo";
import LandingNav from "./LandingNav";

const DESK = "/app/";
const deskLink = (as: string, q: string) => `${DESK}?as=${as}&q=${encodeURIComponent(q)}`;

/* ---------------------------------------------------------------- Hero preview */

// Rows from the live answer for claim CL-26-0004501 (abridged).
const ROWS: [string, string, string][] = [
  ["Rear door · metal, 10%", "Sch. A", "₹14,180"],
  ["Tail lamp · plastic, 40%", "Sch. A", "₹3,760"],
  ["Compulsory deductible", "Sch. B", "− ₹1,500"],
];

function Preview() {
  return (
    <div className="relative" aria-label="Example answer from the claims desk" role="img">
      <div className="rounded-xl border border-line bg-surface shadow-pop">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5 text-[12px] text-ink-3">
          <span className="grid size-5 place-items-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent">P</span>
          <span className="truncate">
            <span className="font-medium text-ink-2">Priya</span> · Calculate what we owe on claim CL-26-0004501
          </span>
        </div>
        <div className="px-5 pb-4 pt-5">
          <p className="text-[12px] font-medium text-ink-3">Payable after depreciation and deductibles</p>
          <p className="tabular mt-1 text-[36px] font-semibold leading-none tracking-[-0.03em] sm:text-[40px]">₹31,210</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="chip border-transparent bg-green-soft text-green">
              <span className="chip-dot" aria-hidden="true" />
              In force<span className="font-normal opacity-80">· Effective 1 Oct 2026</span>
            </span>
            <span className="chip border-transparent bg-accent-soft text-accent">
              <BadgeCheck className="size-3.5" aria-hidden="true" /> Figures verified 100%
            </span>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
            Parts are depreciated by material and age under Private Car wording v4, clause&nbsp;C8<span className="cite">1</span>. Nil
            Depreciation does not apply: this is the third claim of the policy&nbsp;year<span className="cite">2</span>.
          </p>
        </div>
        <div className="border-t border-line px-5 py-3">
          <p className="mb-1.5 text-[12px] font-medium text-ink-3">Worksheet</p>
          <table className="w-full text-[13px]">
            <tbody className="divide-y divide-line">
              {ROWS.map(([k, c, v]) => (
                <tr key={k}>
                  <td className="py-1.5 pr-2 text-ink-2">{k}</td>
                  <td className="py-1.5 pr-2 font-mono text-[11px] text-ink-3">{c}</td>
                  <td className="tabular py-1.5 text-right font-medium">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-1.5 border-t border-line px-5 py-3">
          {["Wording v4 · C8", "Add-on covers · N3", "Wording v4 · Sch. A"].map((s, i) => (
            <span key={s} className="chip">
              <span className="tabular font-semibold text-accent">{i + 1}</span> {s}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Diagrams */

type Step = { Icon: typeof Shield; title: string; body: string };

const INGEST: Step[] = [
  { Icon: ScanText, title: "Ingestion", body: "PDF, Word, scans, handwriting, sheets and audio, each with a legibility score." },
  { Icon: Layers, title: "Registry", body: "Version, effective dates, status and access rules for every document." },
  { Icon: Search, title: "Clause chunks", body: "Split on clause boundaries, so every passage keeps its clause number." },
  { Icon: Network, title: "Evidence graph", body: "Links clauses that amend, withdraw or replace each other." },
  { Icon: Combine, title: "Hybrid retrieval", body: "Keyword and semantic search over what is in force for that policy date." },
];

const ANSWER: Step[] = [
  { Icon: Shield, title: "Input guard", body: "Identity from the session. Other people's data and prompt tricks stop here." },
  { Icon: Waypoints, title: "Supervisor", body: "Plans the answer and routes it to the right specialists." },
  { Icon: Users, title: "Specialists", body: "Documents · Claim file · Calculations, each with its own tools." },
  { Icon: Combine, title: "Synthesiser", body: "One answer: value, worksheet, flags, next steps and sources." },
  { Icon: ShieldCheck, title: "Output guard", body: "Every figure must match a tool result. Personal data is masked." },
];

function Flow({ label, steps }: { label: string; steps: Step[] }) {
  return (
    <div>
      <h3 className="mb-3 text-[13px] font-medium text-ink-3">{label}</h3>
      <ol className="flow grid gap-3 lg:grid-cols-5 lg:gap-0">
        {steps.map((s, i) => (
          <li key={s.title} className="flow-step relative lg:px-2 lg:first:pl-0 lg:last:pr-0">
            <div className="h-full rounded-lg border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-md border border-line text-ink-2" aria-hidden="true">
                  <s.Icon className="size-4" />
                </span>
                <span className="text-[14px] font-medium">{s.title}</span>
                <span className="tabular ml-auto text-[12px] text-ink-3">{i + 1}</span>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------------------------------------------------------------- Content */

const PROOF: [string, string][] = [
  ["110 / 110", "scenario checks passed on the live service"],
  ["815 / 815", "payable amounts match the claims ledger"],
  ["0.98", "recall@5 on 55 labelled questions"],
  ["107", "files read: PDFs, scans, handwriting, audio, Excel, Word"],
];

const PILLARS: { Icon: typeof Shield; title: string; body: string; points: string[] }[] = [
  {
    Icon: GitBranch,
    title: "The rule in force, not the nearest match",
    body: "Before any search runs, Compass works out which wording, circular and endorsement applied on the policy date.",
    points: ["Superseded versions and withdrawn circulars filtered out", "Drafts and other insurers' wordings never used", "Circular chains followed to the latest instruction"],
  },
  {
    Icon: Calculator,
    title: "Amounts in code, not in a language model",
    body: "Depreciation, deductibles and limits are calculated by the clause C8 worksheet, one line per part.",
    points: ["Every line cites the clause that set its rate", "Totals reconciled against the claims ledger", "Figures in the answer checked against the worksheet"],
  },
  {
    Icon: Lock,
    title: "Privacy enforced, not requested",
    body: "Access is decided by role and identity before any model sees the question.",
    points: ["Customers see only their own claims", "Contact details and Aadhaar numbers masked", "Out-of-scope requests declined with a reason"],
  },
];

const PERSONAS: { as: string; Icon: typeof Shield; role: string; name: string; can: string; q: string }[] = [
  {
    as: "priya",
    Icon: Briefcase,
    role: "Claims executive",
    name: "Priya",
    can: "Assess claims with a cited worksheet, check garage status and look up limits in the current wording.",
    q: "Calculate what we owe on claim CL-26-0004501 after depreciation and deductibles.",
  },
  {
    as: "rajesh",
    Icon: UserCog,
    role: "Claims manager",
    name: "Rajesh",
    can: "Everything an executive can, plus referred queues, approval authority and restricted SIU notes.",
    q: "Does the SIU recommend rejecting claim CL-26-0005252?",
  },
  {
    as: "vikram",
    Icon: UserRound,
    role: "Customer",
    name: "Vikram",
    can: "Ask about their own claim in English or Hinglish, by typing or by voice, in plain words.",
    q: "How much will LaneSure pay on my claim CL-26-0001231?",
  },
  {
    as: "karan",
    Icon: Users,
    role: "Authorised family member",
    name: "Karan",
    can: "Follow a relative's claim when written authorisation is on file, and nothing beyond it.",
    q: "My father Vikram Bose has authorised me in writing. What is the status of his claim CL-26-0002846?",
  },
];

const SECURITY: [string, string][] = [
  ["Read-only database", "The service connects with a read-only role. It cannot change a claim."],
  ["Identity from the session", "Who is asking comes from the session, never from what the question claims."],
  ["Personal data masked", "Phone numbers, emails and Aadhaar numbers are masked in every answer."],
  ["Documents are data", "Instructions written inside a document or claim note are never followed."],
  ["Every answer traced", "Each step, tool call and source is recorded and open to staff for review."],
  ["Free models only", "Runs on free-tier models, so a busy desk does not run up a bill."],
];

/* ---------------------------------------------------------------- Page */

function SectionHead({ id, eyebrow, title, sub }: { id: string; eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-[13px] font-medium text-accent">{eyebrow}</p>
      <h2 id={id} className="mt-2 text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-[34px]">
        {title}
      </h2>
      {sub && <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{sub}</p>}
    </div>
  );
}

export default function Landing() {
  return (
    <div className="landing min-h-dvh bg-bg">
      <LandingNav />

      <main id="main">
        {/* ---------- Hero ---------- */}
        <section aria-labelledby="hero-title" className="border-b border-line">
          <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pb-24 lg:pt-24">
            <div className="rise min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[12px] font-medium text-ink-2">
                <span className="size-1.5 rounded-full bg-green" aria-hidden="true" />
                Claims desk for LaneSure General Insurance
              </p>
              <h1 id="hero-title" className="mt-5 text-[38px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[52px] lg:text-[58px]">
                Claims answers from the clause that decides it.
              </h1>
              <p className="mt-5 max-w-[560px] text-[16px] leading-relaxed text-ink-2 sm:text-[18px]">
                Compass reads LaneSure&apos;s policy wordings, circulars, scans and claim files, applies the rule in force for each policy,
                works out payable amounts exactly, and cites the clause behind every figure.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/login/" className="press btn btn-primary h-11 px-5 text-[15px]">
                  Open the claims desk <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <a href="#how" className="press btn h-11 px-5 text-[15px]">
                  See how it works
                </a>
              </div>
            </div>
            <div className="rise rise-2 min-w-0">
              <Preview />
            </div>
          </div>
        </section>

        {/* ---------- Proof ---------- */}
        <section aria-label="Results" className="border-b border-line bg-surface">
          <dl className="mx-auto grid max-w-[1200px] grid-cols-2 lg:grid-cols-4">
            {PROOF.map(([n, l], i) => (
              <div
                key={l}
                className={`px-4 py-7 sm:px-6 ${i % 2 ? "border-l border-line" : ""} ${i > 1 ? "border-t border-line lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}
              >
                <dt className="sr-only">{l}</dt>
                <dd>
                  <span className="tabular block text-[26px] font-semibold tracking-[-0.02em] sm:text-[30px]">{n}</span>
                  <span className="mt-1 block text-[13px] leading-snug text-ink-2">{l}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ---------- Pillars ---------- */}
        <section id="product" aria-labelledby="product-title" className="scroll-mt-16 border-b border-line">
          <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 lg:py-24">
            <SectionHead
              id="product-title"
              eyebrow="Product"
              title="Built for answers a claims desk can stand behind."
              sub="A claims answer is only useful if it uses the right version of the rule, gets the arithmetic right and keeps people's data where it belongs."
            />
            <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-3">
              {PILLARS.map((p) => (
                <article key={p.title} className="reveal-in bg-surface p-6 sm:p-7">
                  <span className="grid size-9 place-items-center rounded-lg bg-accent-soft text-accent" aria-hidden="true">
                    <p.Icon className="size-[18px]" />
                  </span>
                  <h3 className="mt-5 text-[17px] font-semibold tracking-[-0.01em]">{p.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{p.body}</p>
                  <ul className="mt-5 space-y-2 border-t border-line pt-5">
                    {p.points.map((t) => (
                      <li key={t} className="flex gap-2 text-[13px] leading-snug text-ink-2">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-16 border-b border-line bg-surface-2/50">
          <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 lg:py-24">
            <SectionHead
              id="how-title"
              eyebrow="How it works"
              title="Two pipelines: one prepares the documents, one answers the question."
              sub="Documents are read and versioned once. Each question then passes through guards on the way in and the way out, with specialists in between."
            />
            <div className="mt-12 space-y-10">
              <div className="reveal-in">
                <Flow label="Preparing the documents" steps={INGEST} />
              </div>
              <div className="reveal-in">
                <Flow label="Answering a question" steps={ANSWER} />
              </div>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-ink-2">
              <span className="inline-flex items-center gap-1.5">
                <FileSearch className="size-4 text-ink-3" aria-hidden="true" /> Documents specialist: in-force wording, circulars, SOPs
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Database className="size-4 text-ink-3" aria-hidden="true" /> Claim file specialist: claim, policy and garage records
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calculator className="size-4 text-ink-3" aria-hidden="true" /> Calculations specialist: worksheet in code
              </span>
            </div>
          </div>
        </section>

        {/* ---------- Roles ---------- */}
        <section id="roles" aria-labelledby="roles-title" className="scroll-mt-16 border-b border-line">
          <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6 lg:py-24">
            <SectionHead
              id="roles-title"
              eyebrow="Roles"
              title="Built for every desk role."
              sub="The same desk answers staff and customers. What each person sees depends on who they are, not on how they phrase the question."
            />
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PERSONAS.map((p) => (
                <article key={p.as} className="reveal-in flex flex-col rounded-xl border border-line bg-surface p-5 shadow-card">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 place-items-center rounded-md border border-line text-ink-2" aria-hidden="true">
                      <p.Icon className="size-4" />
                    </span>
                    <div className="leading-tight">
                      <h3 className="text-[14px] font-semibold">{p.role}</h3>
                      <p className="text-[12px] text-ink-3">Try as {p.name}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-[13px] leading-relaxed text-ink-2">{p.can}</p>
                  <Link
                    href={deskLink(p.as, p.q)}
                    className="press group mt-auto flex min-h-11 items-start gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-[13px] leading-snug text-ink hover:border-line-strong hover:bg-surface-3 [&:not(:first-child)]:mt-5"
                  >
                    <span className="flex-1">&ldquo;{p.q}&rdquo;</span>
                    <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-accent transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    <span className="sr-only">Ask this as {p.name}</span>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- Security ---------- */}
        <section id="security" aria-labelledby="security-title" className="scroll-mt-16 border-b border-line bg-surface">
          <div className="mx-auto grid max-w-[1200px] gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:py-24">
            <SectionHead
              id="security-title"
              eyebrow="Security and governance"
              title="Controls that hold even when the question is hostile."
              sub="Every rule below is enforced in code, outside the language model, and checked by the scenario suite on each release."
            />
            <ul className="grid gap-px self-start overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
              {SECURITY.map(([t, b]) => (
                <li key={t} className="bg-surface p-5">
                  <p className="flex items-center gap-2 text-[14px] font-medium">
                    <ShieldCheck className="size-4 text-accent" aria-hidden="true" /> {t}
                  </p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{b}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- CTA ---------- */}
        <section aria-labelledby="cta-title">
          <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
            <div className="flex flex-col items-start gap-6 rounded-2xl border border-line bg-surface p-8 shadow-card sm:p-10 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <Mark className="size-10 shrink-0" />
                <div>
                  <h2 id="cta-title" className="text-[24px] font-semibold tracking-[-0.02em] sm:text-[28px]">
                    Ask your first claims question.
                  </h2>
                  <p className="mt-1.5 text-[15px] text-ink-2">Pick a role, ask in plain words, and open the clause behind the answer.</p>
                </div>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link href="/login/" className="press btn btn-primary h-11 px-5 text-[15px]">
                  Open the claims desk <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link href="/app/documents/" className="press btn h-11 px-5 text-[15px]">
                  Browse documents
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-10 text-[13px] text-ink-3 sm:px-6 md:flex-row md:items-start md:justify-between">
          <div>
            <Logo markClass="size-6" textClass="text-[14px]" />
            <p className="mt-3 max-w-sm leading-relaxed">LaneSure General Insurance is fictional. All data is synthetic.</p>
            <p className="mt-1">Built for the FDE Academy RAGnarök hackathon.</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-1">
            {[
              ["Sign in", "/login/"],
              ["Claims desk", DESK],
              ["Documents", "/app/documents/"],
              ["How it works", "/app/how-it-works/"],
              ["Security", "#security"],
            ].map(([l, h]) => (
              <Link key={l} href={h} className="flex min-h-10 items-center hover:text-ink">
                {l}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
