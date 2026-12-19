"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, KeyRound, Loader2, Lock, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Avatar } from "@/components/shell/AppShell";
import { PERSONA_KEY } from "@/components/shell/Workspace";
import { PERSONAS } from "@/lib/personas";

// Sample sign-in for the demo. No credentials are checked and nothing is sent anywhere.
const EMAIL: Record<string, string> = {
  priya: "priya.sharma@lanesure.example",
  rajesh: "rajesh.menon@lanesure.example",
  vikram: "vikram.bose@lanesure.example",
  karan: "karan.bose@lanesure.example",
};
const DEMO_PASSWORD = "compass-demo-2026";

const TRUST = [
  "Answers cite the clause in force for each policy",
  "Payable amounts worked out in code and checked",
  "Each role sees only the data it is allowed to see",
];

export default function Login() {
  const router = useRouter();
  const [who, setWho] = useState("priya");
  const [email, setEmail] = useState(EMAIL.priya);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [busy, setBusy] = useState<"" | "password" | "sso">("");

  const pick = (key: string) => {
    setWho(key);
    setEmail(EMAIL[key]);
    setPassword(DEMO_PASSWORD);
  };

  const signIn = (how: "password" | "sso") => {
    if (busy) return;
    setBusy(how);
    // Typed emails that match a demo account sign in as that account; anything else uses the selected row.
    const typed = Object.keys(EMAIL).find((k) => EMAIL[k] === email.trim().toLowerCase()) || who;
    setTimeout(() => {
      try {
        localStorage.setItem(PERSONA_KEY, typed);
      } catch {}
      router.push("/app/");
    }, 600);
  };

  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[1fr_1.1fr]">
      {/* ---------- Brand panel ---------- */}
      <aside className="relative hidden flex-col justify-between border-r border-line bg-surface-2 p-10 lg:flex xl:p-14">
        <Link href="/" className="press -ml-1 inline-flex min-h-10 w-fit items-center rounded-md px-1" aria-label="Compass home">
          <Logo />
        </Link>
        <div className="max-w-md">
          <h2 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.03em]">Claims answers from the clause that decides it.</h2>
          <ul className="mt-8 space-y-4">
            {TRUST.map((t) => (
              <li key={t} className="flex gap-3 text-[15px] text-ink-2">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
                  <Check className="size-3" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[12px] text-ink-3">LaneSure General Insurance is fictional. All data is synthetic.</p>
      </aside>

      {/* ---------- Sign-in card ---------- */}
      <main id="main" className="flex flex-col px-4 py-6 sm:px-6 lg:justify-center lg:py-10">
        <div className="mb-8 flex items-center justify-between lg:hidden">
          <Link href="/" className="press -ml-1 inline-flex min-h-10 items-center rounded-md px-1" aria-label="Compass home">
            <Logo />
          </Link>
        </div>
        <div className="rise mx-auto w-full max-w-[420px]">
          <Link href="/" className="press mb-2 hidden min-h-10 items-center gap-1.5 rounded-md text-[13px] text-ink-3 hover:text-ink lg:inline-flex">
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to overview
          </Link>
          <div className="rounded-xl border border-line bg-surface p-6 shadow-card sm:p-7">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em]">Sign in to LaneSure claims desk</h1>
            <p className="mt-1 text-[14px] text-ink-2">Use your work account or a demo account.</p>

            <form
              className="mt-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                signIn("password");
              }}
            >
              <label className="block text-[13px] font-medium text-ink-2">
                Work email
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="field mt-1 h-11 text-[16px] sm:text-[14px]"
                  required
                />
              </label>
              <label className="block text-[13px] font-medium text-ink-2">
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field mt-1 h-11 text-[16px] sm:text-[14px]"
                  required
                />
              </label>
              <button type="submit" className="press btn btn-primary h-11 w-full text-[15px]" disabled={!!busy} aria-busy={busy === "password"}>
                {busy === "password" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
                {busy === "password" ? "Signing in…" : "Sign in"}
              </button>
              <button type="button" onClick={() => signIn("sso")} className="press btn h-11 w-full text-[15px]" disabled={!!busy} aria-busy={busy === "sso"}>
                {busy === "sso" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <KeyRound className="size-4" aria-hidden="true" />}
                {busy === "sso" ? "Redirecting…" : "Use SSO"}
              </button>
            </form>

            <div className="mt-6">
              <p className="mb-2 text-[12px] font-medium text-ink-3">Demo accounts</p>
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line" role="radiogroup" aria-label="Demo accounts">
                {PERSONAS.map((p) => {
                  const on = who === p.key;
                  return (
                    <li key={p.key}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => pick(p.key)}
                        className={`press flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left active:!scale-100 ${on ? "bg-accent-soft/60" : "hover:bg-surface-2"}`}
                      >
                        <Avatar p={p} size={28} />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block text-[13px] font-medium text-ink">
                            {p.name} · {p.key === "karan" ? "Customer (authorised family)" : p.roleLabel}
                          </span>
                          <span className="block truncate font-mono text-[11px] text-ink-3">
                            {p.id} · {EMAIL[p.key]}
                          </span>
                        </span>
                        {on && <Check className="size-4 shrink-0 text-accent" aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <p className="mt-5 flex items-start gap-2 rounded-md bg-surface-2 px-3 py-2.5 text-[12px] text-ink-2">
              <ShieldCheck className="mt-px size-4 shrink-0 text-ink-3" aria-hidden="true" />
              Demo environment — sample accounts, synthetic data.
            </p>
          </div>
          <p className="mt-4 text-center text-[13px] text-ink-3">
            Opening a shared link?{" "}
            <Link href="/app/" className="font-medium text-accent hover:underline">
              Go straight to the desk
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
