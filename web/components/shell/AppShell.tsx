"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown, LogOut, FileText, Menu, MessageSquare, Monitor, Moon, SquarePen, Sun, Workflow, X } from "lucide-react";
import type { Role } from "@/lib/api";
import { PERSONAS, ROLE_LABEL, customPersona, displayName, initials, type Persona } from "@/lib/personas";
import { PERSONA_KEY, useWorkspace, type ThemePref } from "./Workspace";
import { Mark } from "@/components/brand/Logo";

const DESK = "/app/";
const NAV = [
  { href: DESK, label: "Assistant", Icon: MessageSquare },
  { href: "/app/documents/", label: "Documents", Icon: FileText },
  { href: "/app/how-it-works/", label: "How it works", Icon: Workflow },
];
const norm = (p: string) => (p.endsWith("/") ? p : p + "/");

export function Avatar({ p, size = 28 }: { p: Persona; size?: number }) {
  const staff = p.role !== "customer";
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full text-[12px] font-semibold ${
        staff ? "bg-accent-soft text-accent" : "bg-surface-3 text-ink-2"
      }`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {initials(p)}
    </span>
  );
}

function AccountMenu() {
  const { persona, newConversation, theme, setTheme } = useWorkspace();
  const router = useRouter();
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [cid, setCid] = useState("");
  const [crole, setCrole] = useState<Role>("customer");
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (p: Persona) => {
    if (p.key !== "custom")
      try {
        localStorage.setItem(PERSONA_KEY, p.key);
      } catch {}
    newConversation(p);
    setOpen(false);
    setCustom(false);
    if (norm(path) !== DESK) router.push(DESK);
  };

  return (
    <div ref={ref} className="relative">
      {open && (
        <div
          role="menu"
          aria-label="Switch user"
          className="pop absolute bottom-[calc(100%+6px)] left-0 right-0 z-50 origin-bottom-left rounded-lg border border-line bg-surface p-1 shadow-pop"
        >
          <p className="px-2 pb-1 pt-1.5 text-[12px] font-medium text-ink-3">Signed in as</p>
          {PERSONAS.map((p) => {
            const on = persona.key === p.key;
            return (
              <button
                key={p.key}
                role="menuitemradio"
                aria-checked={on}
                type="button"
                onClick={() => choose(p)}
                className="press flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-surface-2"
              >
                <Avatar p={p} size={26} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium leading-tight text-ink">{p.name}</span>
                  <span className="block truncate text-[12px] leading-tight text-ink-3">
                    {p.roleLabel} · <span className="font-mono text-[11px]">{p.id}</span>
                  </span>
                </span>
                {on && <Check className="size-4 shrink-0 text-accent" aria-hidden="true" />}
              </button>
            );
          })}
          {!custom ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => setCustom(true)}
              className="press flex min-h-10 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-ink-2 hover:bg-surface-2"
            >
              <span className="grid size-[26px] place-items-center rounded-full border border-dashed border-line-strong text-[12px]" aria-hidden="true">
                ID
              </span>
              {persona.key === "custom" ? `Custom ID · ${persona.id}` : "Custom ID…"}
            </button>
          ) : (
            <form
              className="space-y-2 rounded-md bg-surface-2 p-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (cid.trim()) choose(customPersona(cid.trim().toUpperCase(), crole));
              }}
            >
              <label className="block text-[12px] font-medium text-ink-2">
                User ID
                <input autoFocus value={cid} onChange={(e) => setCid(e.target.value)} placeholder="CU-10042" className="field mt-1 h-9 font-mono" />
              </label>
              <label className="block text-[12px] font-medium text-ink-2">
                Role
                <select value={crole} onChange={(e) => setCrole(e.target.value as Role)} className="field mt-1 h-9">
                  {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex gap-2">
                <button type="button" className="btn flex-1" onClick={() => setCustom(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary flex-1" disabled={!cid.trim()}>
                  Switch
                </button>
              </div>
            </form>
          )}
          <div className="my-1 h-px bg-line" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              try {
                localStorage.removeItem(PERSONA_KEY);
              } catch {}
              setOpen(false);
              router.push("/login/");
            }}
            className="press flex min-h-10 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            <LogOut className="size-4 text-ink-3" aria-hidden="true" /> Sign out
          </button>
          <div className="my-1 h-px bg-line" />
          <div className="flex items-center justify-between gap-2 px-2 py-1">
            <span className="text-[12px] font-medium text-ink-3">Theme</span>
            <div className="flex rounded-md border border-line p-0.5" role="radiogroup" aria-label="Theme">
              {(
                [
                  ["light", Sun],
                  ["dark", Moon],
                  ["system", Monitor],
                ] as [ThemePref, typeof Sun][]
              ).map(([t, I]) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={theme === t}
                  aria-label={t[0].toUpperCase() + t.slice(1)}
                  onClick={() => setTheme(t)}
                  className={`press grid size-7 place-items-center rounded ${theme === t ? "bg-surface-3 text-ink" : "text-ink-3 hover:text-ink"}`}
                >
                  <I className="size-3.5" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="press flex min-h-12 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-surface-3"
      >
        <Avatar p={persona} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-1.5 leading-tight">
            <span className="truncate text-[13px] font-medium">{displayName(persona)}</span>
            {persona.name && <span className="shrink-0 font-mono text-[11px] text-ink-3">{persona.id}</span>}
          </span>
          <span className="block truncate text-[12px] leading-tight text-ink-3">{persona.roleLabel}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-ink-3" aria-hidden="true" />
      </button>
    </div>
  );
}

function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname() || "/";
  const router = useRouter();
  const { conversations, active, newConversation, selectConversation } = useWorkspace();
  const listed = conversations.filter((c) => c.entries.length > 0);

  return (
    <div className="flex h-full flex-col">
      <Link href="/" className="press mx-2 mt-1 flex h-13 items-center gap-2.5 rounded-lg px-2 hover:bg-surface-3" aria-label="Compass home">
        <Mark className="size-7 shrink-0" />
        <span className="min-w-0 leading-tight">
          <span className="block text-[14px] font-semibold tracking-[-0.02em]">Compass</span>
          <span className="block truncate text-[12px] text-ink-3">LaneSure · Claims desk</span>
        </span>
      </Link>

      <div className="px-3 pb-2">
        <button
          type="button"
          onClick={() => {
            newConversation();
            if (norm(path) !== DESK) router.push(DESK);
            onNavigate?.();
          }}
          className="press btn h-9 w-full justify-start gap-2 px-2.5 text-ink-2 shadow-card"
        >
          <SquarePen className="size-4" aria-hidden="true" /> New conversation
        </button>
      </div>

      <nav aria-label="Main" className="px-3">
        <ul className="space-y-px">
          {NAV.map((n) => {
            const on = norm(path) === n.href;
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  onClick={onNavigate}
                  aria-current={on ? "page" : undefined}
                  className={`press flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium ${
                    on ? "bg-surface-3 text-ink" : "text-ink-2 hover:bg-surface-3 hover:text-ink"
                  }`}
                >
                  <n.Icon className={`size-4 ${on ? "text-accent" : "text-ink-3"}`} aria-hidden="true" />
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-3 scroll-thin">
        <p className="px-2.5 pb-1 text-[12px] font-medium text-ink-3">Conversations</p>
        {listed.length === 0 ? (
          <p className="px-2.5 py-1 text-[12px] text-ink-3">Questions you ask this session appear here.</p>
        ) : (
          <ul className="space-y-px">
            {listed.map((c) => {
              const on = active?.id === c.id && norm(path) === DESK;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      selectConversation(c.id);
                      if (norm(path) !== DESK) router.push(DESK);
                      onNavigate?.();
                    }}
                    aria-current={on ? "true" : undefined}
                    className={`press flex min-h-9 w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] ${
                      on ? "bg-surface-3 text-ink" : "text-ink-2 hover:bg-surface-3 hover:text-ink"
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate">{c.entries[0].question}</span>
                    <span className="shrink-0 text-[11px] text-ink-3">{c.persona.name || c.persona.id}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-line p-2">
        <AccountMenu />
      </div>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [sheet, setSheet] = useState(false);
  const path = usePathname();
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [sheet]);
  // Close the mobile sheet on navigation.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- route change closes the sheet
    setSheet(false);
  }, [path]);

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside aria-label="Sidebar" className="hidden w-[240px] shrink-0 border-r border-line bg-sidebar md:block">
        <SidebarBody />
      </aside>

      {sheet && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" aria-label="Close navigation" className="fade absolute inset-0 bg-[var(--scrim)]" onClick={() => setSheet(false)} />
          <div className="sheet-left absolute inset-y-0 left-0 w-[280px] max-w-[85vw] border-r border-line bg-sidebar shadow-pop">
            <button type="button" className="icon-btn absolute right-2 top-3 z-10" aria-label="Close navigation" onClick={() => setSheet(false)}>
              <X className="size-4" aria-hidden="true" />
            </button>
            <SidebarBody onNavigate={() => setSheet(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-2 md:hidden">
          <button type="button" className="icon-btn size-10" aria-label="Open navigation" onClick={() => setSheet(true)}>
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <Link href="/" className="flex items-center gap-2" aria-label="Compass home">
            <Mark className="size-6" />
            <span className="text-[14px] font-semibold tracking-[-0.02em]">Compass</span>
          </Link>
        </div>
        <div id="main" className="flex min-h-0 flex-1 flex-col">
          {children}
        </div>
      </div>
    </div>
  );
}
