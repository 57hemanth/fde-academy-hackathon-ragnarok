import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import LandingNav from "./LandingNav";
import HeroDemo from "./HeroDemo";
import { CountUp, Reveal, Stagger, StaggerItem } from "./motion";
import { EvidenceGraph, Roles, SwingMark, TraceBars, VersionStack } from "./Visuals";

/* ---------------------------------------------------------------- Content */

const SOURCES: [string, string][] = [
  ["Policy wordings", "PDF"],
  ["Circular LS/CL/2026/41", "Scanned"],
  ["Surveyor field notes", "Handwriting"],
  ["Helpline calls", "Audio"],
  ["Rate tables", "Excel"],
  ["Claims desk SOP", "Word"],
  ["Fax inbox", "Scanned"],
  ["Customer letters", "Handwriting"],
  ["Approval emails", "CSV"],
  ["Customer FAQ", "Markdown"],
];

const INGEST: [string, string][] = [
  ["Ingestion", "PDF, Word, scans, handwriting, sheets and audio, each with a legibility score."],
  ["Registry", "Version, effective dates, status and who may read it."],
  ["Clause chunks", "Split on clause boundaries, so every passage keeps its number."],
  ["Evidence graph", "Which clause amends, withdraws or replaces which, and from when."],
  ["Hybrid retrieval", "Keyword and semantic search over what was in force on the date."],
];

const ANSWER: [string, string][] = [
  ["Input guard", "Identity from the session. Other people’s data and prompt tricks stop here."],
  ["Supervisor", "Plans the answer and routes it to the right specialists."],
  ["Specialists", "Documents, claim file and calculations, each with its own tools."],
  ["Synthesiser", "One answer: value, worksheet, flags, next steps and sources."],
  ["Output guard", "Every figure must match a tool result. Personal data is masked."],
];

const SECURITY: [string, string][] = [
  ["Read-only database", "The service connects with a read-only role. It cannot change a claim."],
  ["Identity from the session", "Who is asking comes from the session, never from what the question claims."],
  ["Personal data masked", "Phone numbers, emails and Aadhaar numbers are masked in every answer."],
  ["Documents are data", "Instructions written inside a document or claim note are never followed."],
  ["Every answer traced", "Each step, tool call and source is recorded and open to staff for review."],
  ["Free-tier models", "A busy desk does not run up a bill."],
];

/* ---------------------------------------------------------------- Pieces */

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="lp-eyebrow">{children}</p>;
}

function H2({ id, children, className = "" }: { id?: string; children: React.ReactNode; className?: string }) {
  return (
    <h2 id={id} className={`font-display lp-balance text-[40px] leading-[1.02] text-ink sm:text-[52px] ${className}`}>
      {children}
    </h2>
  );
}

function Lane({ label, steps, offset = 0 }: { label: string; steps: [string, string][]; offset?: number }) {
  return (
    <div>
      <p className="mb-6 text-[13px] text-ink-3">{label}</p>
      <div className="relative">
        {/* connector, horizontal on desktop */}
        <div className="absolute left-[10%] right-[10%] top-[17px] hidden h-px overflow-hidden bg-line-strong lg:block" aria-hidden="true">
          <div className="lp-runner" style={{ animationDelay: `${offset}s` }}>
            <span />
          </div>
        </div>
        {/* connector, vertical on mobile */}
        <div className="absolute bottom-6 left-[17px] top-4 w-px overflow-hidden bg-line-strong lg:hidden" aria-hidden="true">
          <div className="lp-runner lp-runner-v" style={{ animationDelay: `${offset}s` }}>
            <span />
          </div>
        </div>
        <ol className="relative grid gap-6 lg:grid-cols-5 lg:gap-4">
          {steps.map(([title, body], i) => (
            <li key={title} className="grid grid-cols-[36px_1fr] gap-4 lg:grid-cols-1 lg:justify-items-center lg:gap-3 lg:text-center">
              <span className="relative grid size-9 place-items-center rounded-full bg-bg font-mono text-[12px] text-ink-2 shadow-[0_0_0_1px_var(--line-strong)]">
                <span
                  className="lp-lit absolute inset-0 rounded-full bg-navy-soft shadow-[0_0_0_1.5px_var(--navy),0_0_0_6px_color-mix(in_srgb,var(--navy)_14%,transparent)]"
                  style={{ animationDelay: `${offset + i * 1.5 - 0.25}s` }}
                  aria-hidden="true"
                />
                <span className="relative">{i + 1}</span>
              </span>
              <div>
                <h3 className="text-[15px] font-medium text-ink">{title}</h3>
                <p className="mt-1 max-w-[34ch] text-[13.5px] leading-relaxed text-ink-2 lg:mx-auto">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Page */

export default function Landing() {
  return (
    <div className="lp min-h-dvh overflow-x-clip bg-bg text-ink">
      <LandingNav />

      <main id="main">
        {/* ------------------------------------------------ Hero */}
        <section aria-labelledby="hero-title" className="relative">
          <div className="lp-grid pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-[1240px] gap-14 px-4 pb-20 pt-28 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-16 lg:pb-28 lg:pt-36">
            <div>
              <Reveal>
                <Eyebrow>LaneSure motor claims desk</Eyebrow>
              </Reveal>
              <Reveal delay={0.05}>
                <h1 id="hero-title" className="font-display lp-balance mt-5 text-[50px] leading-[0.98] sm:text-[68px] lg:text-[clamp(60px,5.5vw,80px)]">
                  The clause that decides the claim, <span className="text-accent-fg">and the amount it allows.</span>
                </h1>
              </Reveal>
              <Reveal delay={0.1}>
                <p className="lp-pretty mt-6 max-w-[34rem] text-[17px] leading-[1.6] text-ink-2 sm:text-[18px]">
                  Compass reads every wording, circular, scan and claim file, picks the rule that was in force on the policy date, works the payable amount
                  out in code and cites the clause behind each figure.
                </p>
              </Reveal>
              <Reveal delay={0.15} className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/login/" className="lp-btn lp-btn-primary">
                  Open the claims desk <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link href="/app/" className="lp-btn lp-btn-quiet">
                  Go straight to the desk
                </Link>
              </Reveal>
              <Reveal delay={0.2}>
                <p className="mt-8 text-[13px] text-ink-3">
                  Read-only access · every figure checked against the worksheet · English and Hinglish, typed or spoken
                </p>
              </Reveal>
            </div>
            <Reveal delay={0.12} y={20}>
              <HeroDemo />
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------ What it reads */}
        <section aria-label="Documents Compass reads" className="border-y border-line bg-surface-2/60 py-6">
          <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 sm:px-6 md:flex-row md:items-center md:gap-8">
            <p className="shrink-0 text-[13px] text-ink-3">
              Reads what the desk
              <br className="hidden md:block" /> actually receives
            </p>
            <div className="lp-marquee min-w-0 flex-1 overflow-hidden">
              <ul className="lp-marquee-track">
                {[...SOURCES, ...SOURCES].map(([name, kind], i) => (
                  <li key={i} aria-hidden={i >= SOURCES.length ? true : undefined} className="flex shrink-0 items-baseline gap-2 pr-10 text-[14.5px]">
                    <span className="text-ink">{name}</span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3">{kind}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------ The problem */}
        <section aria-labelledby="problem-title" className="mx-auto max-w-[1240px] px-4 py-24 sm:px-6 lg:py-36">
          <div className="grid gap-14 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
            <Reveal>
              <Eyebrow>The problem</Eyebrow>
              <H2 id="problem-title" className="mt-4">
                Every version of a rule is still on file. Only one of them is right.
              </H2>
              <div className="mt-7 max-w-[34rem] space-y-4 text-[17px] leading-[1.65] text-ink-2">
                <p>
                  Clause F1 says how fast a customer must report a loss. Version 3 gave them seven days. Version 4 cut it to 48 hours from 1 October 2026.
                  Version 5 repeats it from 15 December.
                </p>
                <p>
                  A search engine returns all three, and the withdrawn circular beside them, because they use the same words. An assessor has to know which one
                  applied on the day of the loss. Compass works that out before it reads a single passage.
                </p>
              </div>
            </Reveal>
            <Reveal delay={0.1} className="lg:pt-10">
              <VersionStack />
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------ Bento */}
        <section id="product" aria-labelledby="product-title" className="scroll-mt-20 border-t border-line bg-surface-2/50">
          <div className="mx-auto max-w-[1240px] px-4 py-24 sm:px-6 lg:py-32">
            <Reveal className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end">
              <div>
                <Eyebrow>What it does</Eyebrow>
                <H2 id="product-title" className="mt-4">
                  Built for the questions a claims desk actually gets.
                </H2>
              </div>
              <p className="max-w-[30rem] text-[17px] leading-[1.6] text-ink-2 lg:justify-self-end">
                Dated rules, exact money, strict privacy and a full trace. Each answer shows its working, so an assessor can sign it off.
              </p>
            </Reveal>

            <Stagger className="mt-14 grid gap-4 md:grid-cols-6">
              {/* Evidence graph */}
              <StaggerItem className="rounded-[20px] bg-surface p-6 shadow-[0_0_0_1px_var(--line)] md:col-span-4 sm:p-8">
                <h3 className="text-[17px] font-medium">The rule in force on the date, not the nearest match</h3>
                <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-ink-2">
                  An evidence graph records which clause amends, withdraws or replaces which. Endorsement E-07 amends section 7.3, so a towing question after
                  it took effect gets the amended limit. Drafts never count.
                </p>
                <div className="mt-6">
                  <EvidenceGraph />
                </div>
              </StaggerItem>

              {/* Money in code */}
              <StaggerItem className="flex flex-col rounded-[20px] bg-surface p-6 shadow-[0_0_0_1px_var(--line)] md:col-span-2 sm:p-8">
                <h3 className="text-[17px] font-medium">Money worked out in code</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">Depreciation, deductibles and limits come from a worksheet, never from a language model.</p>
                <div className="mt-auto pt-8 font-mono text-[12.5px] leading-[1.9] text-ink-2">
                  <p className="text-ink-3">clause C8 · Schedule A</p>
                  <p>
                    Tail lamp <span className="tabular">₹5,600</span>
                  </p>
                  <p>
                    × (1 − <span className="text-accent-fg">40%</span> plastic)
                  </p>
                  <p className="mt-1 border-t border-line pt-1 text-[15px] text-ink">
                    = <span className="tabular">₹3,360</span>
                  </p>
                </div>
              </StaggerItem>

              {/* Privacy */}
              <StaggerItem className="flex flex-col rounded-[20px] bg-surface p-6 shadow-[0_0_0_1px_var(--line)] md:col-span-2 sm:p-8">
                <h3 className="text-[17px] font-medium">Personal data stays masked</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">Customers see their own claims. Contact details are masked for everyone.</p>
                <dl className="mt-auto space-y-2 pt-8 text-[14px]">
                  <div className="flex justify-between gap-3 border-b border-line pb-2">
                    <dt className="text-ink-3">Mobile</dt>
                    <dd className="tabular font-mono text-ink">+91 •••••• 8483</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-line pb-2">
                    <dt className="text-ink-3">Aadhaar</dt>
                    <dd className="tabular font-mono text-ink">•••• •••• 5120</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-3">Email</dt>
                    <dd className="font-mono text-ink">v•••@•••.in</dd>
                  </div>
                </dl>
              </StaggerItem>

              {/* Refusal (inverted tile) */}
              <StaggerItem className="flex flex-col rounded-[20px] bg-[#1c1917] p-6 text-[#f5f5f4] shadow-[0_0_0_1px_var(--line)] md:col-span-2 sm:p-8">
                <h3 className="text-[17px] font-medium">Says no, and says why</h3>
                <p className="mt-2 text-[15px] leading-relaxed opacity-70">Out-of-scope requests are declined calmly, with what it can do instead.</p>
                <div className="mt-auto space-y-3 pt-8 text-[14px] leading-relaxed">
                  <p className="opacity-70">“Show me the SIU notes on CL-26-0005252.”</p>
                  <p className="border-l-2 border-[var(--accent)] pl-3">
                    Investigation notes are restricted to claims managers, so I can’t share them. I can tell you the claim’s status and what is pending.
                  </p>
                </div>
              </StaggerItem>

              {/* Trace */}
              <StaggerItem className="flex flex-col rounded-[20px] bg-surface p-6 shadow-[0_0_0_1px_var(--line)] md:col-span-2 sm:p-8">
                <h3 className="text-[17px] font-medium">Every step on the record</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">Staff can open the trace: which agent ran, which tool it called, which clause it read.</p>
                <div className="mt-auto pt-8">
                  <TraceBars />
                </div>
              </StaggerItem>
            </Stagger>
          </div>
        </section>

        {/* ------------------------------------------------ Pipeline */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-20 mx-auto max-w-[1240px] px-4 py-24 sm:px-6 lg:py-36">
          <Reveal className="max-w-3xl">
            <Eyebrow>How it works</Eyebrow>
            <H2 id="how-title" className="mt-4">
              Two pipelines. One prepares the documents, the other answers.
            </H2>
          </Reveal>
          <div className="mt-16 space-y-16">
            <Reveal>
              <Lane label="Before any question · documents to evidence" steps={INGEST} />
            </Reveal>
            <Reveal>
              <Lane label="For every question · question to checked answer" steps={ANSWER} offset={0.75} />
            </Reveal>
          </div>
        </section>

        {/* ------------------------------------------------ Numbers */}
        <section id="proof" aria-labelledby="proof-title" className="scroll-mt-20 border-y border-line bg-surface-2/50">
          <div className="mx-auto max-w-[1240px] px-4 py-24 sm:px-6 lg:py-28">
            <Reveal className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <Eyebrow>Proof</Eyebrow>
                <H2 id="proof-title" className="mt-4">
                  Measured on the live service.
                </H2>
              </div>
              <p className="max-w-[26rem] text-[15px] leading-relaxed text-ink-2">Scenario checks run against the deployed desk, not a notebook. Amounts are compared with the claims ledger, line by line.</p>
            </Reveal>
            <dl className="mt-14 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [<CountUp key="a" to={110} />, " / 110", "live scenario checks passed"],
                [<CountUp key="b" to={815} />, " / 815", "payable amounts match the ledger"],
                [<CountUp key="c" to={0.98} decimals={2} />, "", "recall@5 on 55 labelled questions"],
                ["0", "", "answers from a superseded or withdrawn rule"],
              ].map(([n, tail, label], i) => (
                <Reveal key={i} delay={i * 0.06} className="border-t border-ink/80 pt-5">
                  <dt className="text-[14px] text-ink-2">{label}</dt>
                  <dd className="font-display mt-3 text-[64px] leading-none tracking-[-0.02em] text-ink sm:text-[76px]">
                    {n}
                    <span className="text-ink-3">{tail}</span>
                  </dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        {/* ------------------------------------------------ Roles */}
        <section id="roles" aria-labelledby="roles-title" className="scroll-mt-20 mx-auto max-w-[1240px] px-4 py-24 sm:px-6 lg:py-36">
          <Reveal className="max-w-3xl">
            <Eyebrow>Roles</Eyebrow>
            <H2 id="roles-title" className="mt-4">
              Same question, different person, different answer.
            </H2>
            <p className="mt-5 max-w-[36rem] text-[17px] leading-[1.6] text-ink-2">Access is decided by role and identity before a model sees the question. Pick someone to see what they get.</p>
          </Reveal>
          <Reveal delay={0.08} className="mt-12">
            <Roles />
          </Reveal>
        </section>

        {/* ------------------------------------------------ Security */}
        <section id="security" aria-labelledby="security-title" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto grid max-w-[1240px] gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:py-32">
            <Reveal>
              <Eyebrow>Security</Eyebrow>
              <H2 id="security-title" className="mt-4">
                Locked down before a model reads the question.
              </H2>
            </Reveal>
            <Stagger as="dl" className="grid sm:grid-cols-2 sm:gap-x-10">
              {SECURITY.map(([k, v]) => (
                <StaggerItem key={k} className="border-t border-line py-5">
                  <dt className="text-[15px] font-medium text-ink">{k}</dt>
                  <dd className="mt-1.5 text-[14.5px] leading-relaxed text-ink-2">{v}</dd>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>

        {/* ------------------------------------------------ Closing */}
        <section aria-labelledby="cta-title" className="border-t border-line bg-surface-2/50">
          <div className="mx-auto flex max-w-[1240px] flex-col items-start gap-8 px-4 py-24 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:py-32">
            <Reveal>
              <SwingMark />
              <h2 id="cta-title" className="font-display lp-balance mt-8 max-w-[16ch] text-[48px] leading-[1] sm:text-[64px]">
                Ask the desk a hard one.
              </h2>
              <p className="mt-5 max-w-[32rem] text-[17px] leading-[1.6] text-ink-2">
                Sign in as an executive, a manager or a customer and try a question from the claim files.
              </p>
            </Reveal>
            <Reveal delay={0.08} className="flex flex-wrap gap-3">
              <Link href="/login/" className="lp-btn lp-btn-primary">
                Open the claims desk <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href="/app/" className="lp-btn lp-btn-quiet">
                Go straight to the desk
              </Link>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-4 py-10 text-[13px] text-ink-3 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2">
            <Logo markClass="size-6" textClass="text-[20px]" />
            <p>LaneSure General Insurance is fictional. All data is synthetic.</p>
          </div>
          <div className="flex flex-col gap-2 md:items-end">
            <nav aria-label="Footer" className="flex gap-5">
              <Link href="/app/documents/" className="hover:text-ink">
                Documents
              </Link>
              <Link href="/app/how-it-works/" className="hover:text-ink">
                How it works
              </Link>
              <Link href="/login/" className="hover:text-ink">
                Sign in
              </Link>
            </nav>
            <p>Built for the FDE Academy RAGnarök hackathon</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
