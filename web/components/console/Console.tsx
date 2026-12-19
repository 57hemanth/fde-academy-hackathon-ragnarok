"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  BookOpen,
  Calculator,
  ChevronRight,
  Inbox,
  Languages,
  Mic,
  MicOff,
  PanelRight,
  Scale,
  ShieldCheck,
  Square,
  UserRound,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Wrench,
} from "lucide-react";
import { ApiError, ask, getTrace } from "@/lib/api";
import { newId } from "@/lib/format";
import { displayName, isStaffRole, type QuickIcon } from "@/lib/personas";
import { useRecognition, useSynthesis } from "@/lib/speech";
import { useWorkspace, type Entry } from "@/components/shell/Workspace";
import AnswerCard from "./AnswerCard";
import Inspector, { type InspectorTab } from "./Inspector";
import { ErrorCard, LoadingCard } from "./StatusCards";
import type { TraceState } from "./TraceTimeline";

const ICONS: Record<QuickIcon, typeof Calculator> = {
  calculator: Calculator,
  garage: Wrench,
  approve: ShieldCheck,
  rule: BookOpen,
  queue: Inbox,
  siu: Scale,
  status: UserRound,
  pay: Wallet,
  language: Languages,
  family: Users,
};

// The claims data is dated to this desk day.
const DESK_DATE = "Friday, 18 Dec 2026";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function Console() {
  const { persona, active, updateConversation, epoch } = useWorkspace();
  const staff = isStaffRole(persona.role);
  const entries = active?.entries || [];
  const busy = entries.some((e) => e.status === "loading");

  const [input, setInput] = useState("");
  const [speakAnswers, setSpeakAnswers] = useState(false);
  const [toast, setToast] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<InspectorTab>("sources");
  const [openCite, setOpenCite] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [traces, setTraces] = useState<Record<string, TraceState>>({});

  const abortRef = useRef<AbortController | null>(null);
  const speakRef = useRef(speakAnswers);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const synth = useSynthesis();

  useEffect(() => {
    speakRef.current = speakAnswers;
  }, [speakAnswers]);

  // Switching conversation or user cancels anything in flight and resets local view state.
  useEffect(() => {
    abortRef.current?.abort();
    synth.cancel();
     
    setSheetOpen(false);
    setOpenCite(null);
    const last = [...(active?.entries || [])].reverse().find((e) => e.status === "done");
    setSelectedId(last?.id || null);
     
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [epoch]);

  const showToast = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 5000);
  }, []);

  const scrollToEnd = () =>
    setTimeout(() => {
      const el = scrollRef.current;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, 40);

  const loadTrace = useCallback(async (entryId: string, traceId?: string, force = false) => {
    if (!traceId) return;
    let skip = false;
    setTraces((t) => {
      const cur = t[entryId];
      if (!force && cur && (cur.status === "loading" || cur.status === "done")) {
        skip = true;
        return t;
      }
      return { ...t, [entryId]: { status: "loading" } };
    });
    if (skip) return;
    try {
      const trace = await getTrace(traceId);
      setTraces((t) => ({ ...t, [entryId]: { status: "done", trace } }));
    } catch (e) {
      setTraces((t) => ({ ...t, [entryId]: { status: "error", error: e instanceof ApiError ? e.message : "" } }));
    }
  }, []);

  const send = useCallback(
    async (raw: string, fromVoice: boolean, replaceId?: string) => {
      const question = raw.trim();
      if (!question || !active) return;
      if (active.entries.some((e) => e.status === "loading")) return;
      synth.cancel();
      if (fromVoice) setSpeakAnswers(true);
      const convId = active.id;
      const who = active.persona;
      const id = replaceId || newId();
      const entry: Entry = { id, question, fromVoice, startedAt: Date.now(), askedAt: Date.now(), status: "loading" };
      updateConversation(convId, (c) => ({
        ...c,
        entries: replaceId ? c.entries.map((e) => (e.id === replaceId ? entry : e)) : [...c.entries, entry],
      }));
      setInput("");
      scrollToEnd();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const data = await ask(
          { question, user: { id: who.id, role: who.role }, conversation_id: active.serverId || null, debug: isStaffRole(who.role) },
          ctrl.signal,
        );
        updateConversation(convId, (c) => ({
          ...c,
          serverId: data.conversation_id || c.serverId,
          entries: c.entries.map((e) => (e.id === id ? { ...e, status: "done", data } : e)),
        }));
        if (ctrl.signal.aborted) return;
        if (isStaffRole(who.role)) {
          setSelectedId(id);
          setOpenCite(null);
          setTab("sources");
        }
        if (speakRef.current || fromVoice) synth.speak(id, (data.refused ? "I can't share that. " : "") + (data.answer || ""));
        // Bring the top of the new answer into view (the headline matters more than the footer).
        setTimeout(() => {
          const el = document.getElementById("entry-" + id);
          const box = scrollRef.current;
          if (el && box) box.scrollTo({ top: el.offsetTop - 16, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }, 60);
      } catch (err) {
        const e = err instanceof ApiError ? err : new ApiError("network", "Network error");
        if (e.message === "cancelled") {
          updateConversation(convId, (c) => ({ ...c, entries: c.entries.filter((x) => x.id !== id) }));
          return;
        }
        updateConversation(convId, (c) => ({
          ...c,
          entries: c.entries.map((x) => (x.id === id ? { ...x, status: "error", error: { kind: e.kind, message: e.message } } : x)),
        }));
      } finally {
        if (!ctrl.signal.aborted) inputRef.current?.focus({ preventScroll: true });
      }
    },
    [active, synth, updateConversation],
  );

  // ?q= deep link asks straight away (once a conversation exists).
  const deepLinked = useRef(false);
  useEffect(() => {
    if (deepLinked.current || !active) return;
    deepLinked.current = true;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) send(q, false);
  }, [active, send]);

  const rec = useRecognition({
    onInterim: (t) => setInput(t),
    onFinal: (t) => send(t, true),
    onError: showToast,
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetOpen(false);
        synth.cancel();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [synth]);

  // The inspector follows the chosen answer, or the latest one. Before any answer exists it is hidden.
  const latestDone = [...entries].reverse().find((e) => e.status === "done") || null;
  const selected = entries.find((e) => e.id === selectedId && e.status === "done") || latestDone;
  const showInspector = staff && !!selected;
  useEffect(() => {
    if (staff && selected && tab === "trace") loadTrace(selected.id, selected.data?.trace_id);
  }, [staff, selected, tab, loadTrace]);

  const isMobile = () => matchMedia("(max-width: 1023px)").matches;
  const openInspector = (id: string, t: InspectorTab, cite: number | null = null) => {
    setSelectedId(id);
    setTab(t);
    setOpenCite(cite);
    if (isMobile()) setSheetOpen(true);
  };

  const fill = (q: string) => {
    setInput(q);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(q.length, q.length);
      }
    });
  };

  const autosize = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 168) + "px";
  };
  useEffect(() => autosize(inputRef.current), [input]);

  const cancel = () => abortRef.current?.abort();
  const helpItems = persona.actions.map((a) => ({ title: a.title + " — " + a.desc.toLowerCase(), q: a.q }));

  const inspector = (onClose?: () => void) => (
    <Inspector
      data={selected?.data || null}
      tab={tab}
      setTab={setTab}
      openCite={openCite}
      setOpenCite={setOpenCite}
      trace={(selected && traces[selected.id]) || { status: "idle" }}
      onRetryTrace={() => selected && loadTrace(selected.id, selected.data?.trace_id, true)}
      onClose={onClose}
    />
  );

  return (
    <div className="flex min-h-0 flex-1">
      <section aria-label="Assistant" className="flex min-w-0 flex-1 flex-col">
        {/* ---------- Top bar ---------- */}
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-bg px-4">
          <h1 className="min-w-0 flex-1 truncate text-[13px] font-medium">
            {entries.length ? entries[0].question : "New conversation"}
            <span className="ml-2 hidden font-normal text-ink-3 sm:inline">
              {displayName(persona)} · {persona.roleLabel}
            </span>
          </h1>
          <button
            type="button"
            role="switch"
            aria-checked={speakAnswers}
            onClick={() => {
              if (!synth.supported) return showToast("Reading answers aloud isn't supported in this browser.");
              setSpeakAnswers((s) => {
                if (s) synth.cancel();
                return !s;
              });
            }}
            title="Read answers aloud"
            className={`press btn btn-ghost h-8 px-2 ${speakAnswers ? "!bg-accent-soft !text-accent" : ""}`}
          >
            {speakAnswers ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
            <span className="hidden sm:inline">Read aloud</span>
          </button>
          {showInspector && (
            <button
              type="button"
              className="press btn btn-ghost h-8 px-2 lg:hidden"
              onClick={() => setSheetOpen(true)}
              aria-label="Show sources"
            >
              <PanelRight className="size-4" aria-hidden="true" /> Sources
            </button>
          )}
        </div>

        {/* ---------- Thread ---------- */}
        <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto scroll-thin" aria-live="polite" aria-relevant="additions">
          <div className="mx-auto w-full max-w-[760px] px-4 py-6 sm:py-8">
            {entries.length === 0 && (
              <div className="enter">
                <p className="text-[13px] text-ink-3">{DESK_DATE}</p>
                <h2 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
                  {greeting()}
                  {persona.name ? `, ${persona.name}` : ""}
                </h2>
                <p className="mt-1.5 text-[14px] text-ink-2">
                  {staff
                    ? "Ask about a claim, a clause or a garage. Every figure links to the clause behind it."
                    : "Ask about your claim in English or Hinglish. Every answer shows which part of your policy it comes from."}
                </p>

                <p className="mb-2 mt-8 text-[12px] font-medium text-ink-3">Start with</p>
                <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card">
                  {persona.actions.map((a) => {
                    const I = ICONS[a.icon];
                    return (
                      <li key={a.title}>
                        <button
                          type="button"
                          onClick={() => fill(a.q)}
                          className="press group flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 active:!scale-100"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-md border border-line bg-surface text-ink-2" aria-hidden="true">
                            <I className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[14px] font-medium text-ink">{a.title}</span>
                            <span className="block truncate text-[13px] text-ink-3">{a.desc}</span>
                          </span>
                          <ChevronRight
                            className="size-4 shrink-0 text-ink-3 transition-transform duration-150 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {!rec.supported && <p className="mt-4 text-[12px] text-ink-3">Voice questions need Chrome or Edge. You can always type.</p>}
              </div>
            )}

            <div className="space-y-4">
              {entries.map((e) => (
                <div key={e.id} id={"entry-" + e.id} className="scroll-mt-4">
                  {e.status === "loading" && (
                    <div className="space-y-2">
                      <p className="px-1 text-[13px] text-ink-2">
                        <span className="font-medium text-ink">{displayName(persona)}</span> · {e.question}
                      </p>
                      <LoadingCard startedAt={e.startedAt} onCancel={cancel} />
                    </div>
                  )}
                  {e.status === "error" && e.error && (
                    <div className="space-y-2">
                      <p className="px-1 text-[13px] text-ink-2">
                        <span className="font-medium text-ink">{displayName(persona)}</span> · {e.question}
                      </p>
                      <ErrorCard kind={e.error.kind} message={e.error.message} onRetry={() => send(e.question, e.fromVoice, e.id)} />
                    </div>
                  )}
                  {e.status === "done" && e.data && (
                    <AnswerCard
                      question={e.question}
                      asker={displayName(active?.persona || persona)}
                      askedAt={e.askedAt}
                      fromVoice={e.fromVoice}
                      data={e.data}
                      staff={staff}
                      selected={showInspector && selected?.id === e.id}
                      speaking={synth.speakingId === e.id}
                      canSpeak={synth.supported}
                      activeCite={selected?.id === e.id ? openCite : null}
                      onSelect={() => setSelectedId(e.id)}
                      onTrace={() => openInspector(e.id, "trace")}
                      onCite={(i) => openInspector(e.id, "sources", i)}
                      onSpeak={() => synth.speak(e.id, (e.data!.refused ? "I can't share that. " : "") + (e.data!.answer || ""))}
                      onStopSpeak={synth.cancel}
                      helpItems={helpItems}
                      onFill={fill}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ---------- Composer ---------- */}
        <form
          className="shrink-0 bg-bg px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(input, false);
          }}
        >
          <div className="mx-auto w-full max-w-[760px]">
            {rec.listening && (
              <p className="fade mb-1.5 flex items-center gap-2 px-1 text-[12px] font-medium text-red" aria-live="polite">
                <span className="size-1.5 animate-pulse rounded-full bg-red motion-reduce:animate-none" aria-hidden="true" />
                Listening… (en-IN)
              </p>
            )}
            <div
              className={`flex items-end gap-1 rounded-xl border bg-surface p-1.5 pl-3.5 shadow-card transition-[border-color,box-shadow] duration-150 focus-within:border-line-strong focus-within:shadow-pop ${
                rec.listening ? "border-red/50" : "border-line-strong/70"
              }`}
            >
              <label htmlFor="q" className="sr-only">
                Your question
              </label>
              <textarea
                id="q"
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(input, false);
                  }
                }}
                aria-busy={busy}
                placeholder={rec.listening ? "Listening…" : staff ? "Ask about a claim or clause" : "Ask about your claim"}
                className="max-h-[168px] min-h-10 flex-1 resize-none bg-transparent py-2 text-[16px] leading-6 outline-none placeholder:text-ink-3 focus-visible:outline-none sm:text-[14px]"
              />
              <button
                type="button"
                onClick={() => {
                  if (busy) return;
                  synth.cancel();
                  rec.start();
                }}
                aria-pressed={rec.listening}
                aria-label={rec.listening ? "Stop listening" : "Ask by voice"}
                title={rec.supported ? "Ask by voice" : "Voice input isn't supported in this browser"}
                className={`press grid size-10 shrink-0 place-items-center rounded-lg ${
                  rec.listening ? "level-ring bg-red text-white" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                } ${!rec.supported ? "opacity-50" : ""}`}
              >
                {rec.listening ? <Square className="size-3.5 fill-current" aria-hidden="true" /> : rec.supported ? <Mic className="size-[18px]" aria-hidden="true" /> : <MicOff className="size-[18px]" aria-hidden="true" />}
              </button>
              {busy ? (
                <button type="button" onClick={cancel} aria-label="Stop" className="press grid size-10 shrink-0 place-items-center rounded-lg bg-ink text-bg">
                  <Square className="size-3.5 fill-current" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send"
                  className="press grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-ink hover:bg-accent-hover disabled:bg-surface-3 disabled:text-ink-3"
                >
                  <ArrowUp className="size-[18px]" aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="mt-1.5 hidden h-4 px-1 text-[11px] text-ink-3 sm:block" aria-live="polite">
              {toast || (
                <>
                  <kbd className="font-sans">Enter</kbd> to send · <kbd className="font-sans">Shift Enter</kbd> for a new line
                </>
              )}
            </p>
            {toast && <p className="mt-1.5 px-1 text-[12px] text-ink-2 sm:hidden">{toast}</p>}
          </div>
        </form>
      </section>

      {/* ---------- Inspector (staff) ---------- */}
      {showInspector && (
        <>
          <aside aria-label="Inspector" className="enter hidden w-[360px] shrink-0 border-l border-line bg-surface lg:block">
            {inspector()}
          </aside>
          {sheetOpen && (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Sources">
              <button type="button" aria-label="Close" className="fade absolute inset-0 bg-[var(--scrim)]" onClick={() => setSheetOpen(false)} />
              <div className="sheet-up absolute inset-x-0 bottom-0 flex h-[80dvh] flex-col overflow-hidden rounded-t-xl border-t border-line bg-surface shadow-pop">
                <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-line-strong" aria-hidden="true" />
                <div className="min-h-0 flex-1">{inspector(() => setSheetOpen(false))}</div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
