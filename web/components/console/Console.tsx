"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Mic, MicOff, Plus, SendHorizontal, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { ApiError, ask, getTrace, type AskResponse, type Role } from "@/lib/api";
import { findEvidence, newId } from "@/lib/format";
import { PERSONAS, ROLE_LABEL, customPersona, isStaffRole, type Persona } from "@/lib/personas";
import { useRecognition, useSynthesis } from "@/lib/speech";
import AnswerCard, { EvidenceBlock } from "./AnswerCard";
import { ErrorCard, LoadingCard } from "./StatusCards";
import TraceTimeline, { type TraceState } from "./TraceTimeline";

type Entry = {
  id: string;
  question: string;
  fromVoice: boolean;
  startedAt: number;
  status: "loading" | "done" | "error";
  data?: AskResponse;
  error?: { kind: ApiError["kind"]; message: string };
};

export default function Console() {
  const [persona, setPersona] = useState<Persona>(PERSONAS[0]);
  const [convId, setConvId] = useState<string>("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState("");
  const [speakAnswers, setSpeakAnswers] = useState(false);
  const [toast, setToast] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelTab, setPanelTab] = useState<"evidence" | "trace">("evidence");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [traces, setTraces] = useState<Record<string, TraceState>>({});
  const [customOpen, setCustomOpen] = useState(false);
  const [customId, setCustomId] = useState("");
  const [customRole, setCustomRole] = useState<Role>("customer");

  const staff = isStaffRole(persona.role);
  const busy = entries.some((e) => e.status === "loading");
  const abortRef = useRef<AbortController | null>(null);
  const convRef = useRef("");
  const speakRef = useRef(speakAnswers);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const threadEnd = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const synth = useSynthesis();

  useEffect(() => {
    speakRef.current = speakAnswers;
  }, [speakAnswers]);

  const showToast = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 6000);
  }, []);

  const newConversation = useCallback(() => {
    abortRef.current?.abort();
    synth.cancel();
    const id = newId();
    convRef.current = id;
    setConvId(id);
    setEntries([]);
    setSelectedId(null);
    setHighlight(null);
    setDrawerOpen(false);
    setInput("");
  }, [synth]);

  // First conversation id is created on the client only.
  // Deep links: ?as=vikram selects a persona, ?q=... asks a question straight away.
  const [pendingQ, setPendingQ] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = PERSONAS.find((x) => x.key === params.get("as"));
    if (p) setPersona(p);
    newConversation();
    if (params.get("q")) setPendingQ(params.get("q"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choosePersona = (p: Persona) => {
    setPersona(p);
    setCustomOpen(false);
    newConversation();
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 0);
  };

  const scrollToEnd = () =>
    setTimeout(() => threadEnd.current?.scrollIntoView({ block: "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 40);

  const loadTrace = useCallback(
    async (entryId: string, traceId?: string, force = false) => {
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
        setTraces((t) => ({ ...t, [entryId]: { status: "error", error: e instanceof ApiError ? e.message : "error" } }));
      }
    },
    [],
  );

  const send = useCallback(
    async (raw: string, fromVoice: boolean, replaceId?: string) => {
      const question = raw.trim();
      if (!question) return;
      if (entries.some((e) => e.status === "loading")) return;
      synth.cancel();
      if (fromVoice) setSpeakAnswers(true);
      const id = replaceId || newId();
      const entry: Entry = { id, question, fromVoice, startedAt: Date.now(), status: "loading" };
      setEntries((es) => (replaceId ? es.map((e) => (e.id === replaceId ? entry : e)) : [...es, entry]));
      setInput("");
      scrollToEnd();
      const myConv = convRef.current;
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const data = await ask(
          { question, user: { id: persona.id, role: persona.role }, conversation_id: myConv || null, debug: isStaffRole(persona.role) },
          ctrl.signal,
        );
        if (convRef.current !== myConv) return;
        if (data.conversation_id && data.conversation_id !== myConv) {
          convRef.current = data.conversation_id;
          setConvId(data.conversation_id);
        }
        setEntries((es) => es.map((e) => (e.id === id ? { ...e, status: "done", data } : e)));
        if (isStaffRole(persona.role)) {
          setSelectedId(id);
          setHighlight(null);
        }
        if (speakRef.current || fromVoice) synth.speak(id, (data.refused ? "I can't share that. " : "") + (data.answer || ""));
        scrollToEnd();
      } catch (err) {
        if (convRef.current !== myConv) return;
        const e = err instanceof ApiError ? err : new ApiError("network", "Network error");
        if (e.message === "cancelled") return;
        setEntries((es) => es.map((x) => (x.id === id ? { ...x, status: "error", error: { kind: e.kind, message: e.message } } : x)));
      } finally {
        if (convRef.current === myConv) inputRef.current?.focus({ preventScroll: true });
      }
    },
    [entries, persona, synth],
  );

  useEffect(() => {
    if (pendingQ && convId) {
      setPendingQ(null);
      send(pendingQ, false);
    }
  }, [pendingQ, convId, send]);

  const rec = useRecognition({
    onInterim: (t) => setInput(t),
    onFinal: (t) => send(t, true),
    onError: showToast,
  });

  // Escape closes drawer / stops speech.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerOpen(false);
        synth.cancel();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [synth]);

  // Load trace when the trace tab is shown for the selected answer.
  const selected = entries.find((e) => e.id === selectedId && e.status === "done");
  useEffect(() => {
    if (staff && selected && panelTab === "trace") loadTrace(selected.id, selected.data?.trace_id);
  }, [staff, selected, panelTab, loadTrace]);

  const onWhy = (id: string) => {
    setSelectedId(id);
    setPanelTab("trace");
    if (matchMedia("(max-width: 1023px)").matches) setDrawerOpen(true);
  };
  const onCite = (id: string, src: string) => {
    if (!staff) return;
    setSelectedId(id);
    setPanelTab("evidence");
    setHighlight(src);
  };

  const autosize = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  };
  useEffect(() => autosize(inputRef.current), [input]);

  const doneCount = entries.filter((e) => e.status === "done").length;

  /* ---------- Side panel content ---------- */
  const panel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-line p-2" role="tablist" aria-label="Answer details">
        {(["evidence", "trace"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={panelTab === t}
            onClick={() => setPanelTab(t)}
            className={`press relative rounded-md px-3 py-1.5 text-sm font-medium ${panelTab === t ? "bg-brand-soft text-brand" : "text-ink-2 hover:bg-surface-2"}`}
          >
            {t === "evidence" ? "Evidence" : "Why this answer"}
          </button>
        ))}
        <button type="button" className="press btn ml-auto lg:hidden" onClick={() => setDrawerOpen(false)} aria-label="Close details">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4" role="tabpanel">
        {!selected ? (
          <p className="text-sm text-ink-3">Ask a question. The clauses behind each answer and the steps taken to reach it appear here.</p>
        ) : panelTab === "evidence" ? (
          <div className="space-y-2">
            <p className="mb-1 text-xs text-ink-3">
              Answer {entries.filter((e) => e.status === "done").findIndex((e) => e.id === selected.id) + 1} · {selected.data?.sources?.length || 0} sources
            </p>
            {(selected.data?.sources || []).length === 0 && (selected.data?.evidence || []).length === 0 && (
              <p className="text-sm text-ink-3">No sources were cited for this answer.</p>
            )}
            {(selected.data?.evidence || []).map((ev, i) => (
              <EvidenceBlock key={"e" + i} ev={ev} src={ev.cite} staff highlight={!!highlight && (ev.cite === highlight || highlight.includes(ev.cite) || ev.cite.includes(highlight))} />
            ))}
            {(selected.data?.sources || [])
              .filter((s) => !findEvidence(selected.data!, s))
              .map((s, i) => (
                <EvidenceBlock key={"s" + i} src={s} staff highlight={highlight === s} />
              ))}
          </div>
        ) : (
          <TraceTimeline
            hasTrace={!!selected.data?.trace_id}
            state={traces[selected.id] || { status: "idle" }}
            onRetry={() => loadTrace(selected.id, selected.data?.trace_id, true)}
          />
        )}
      </div>
    </div>
  );

  return (
    <div className={`mx-auto flex w-full min-w-0 flex-1 flex-col ${staff ? "max-w-[1440px]" : "max-w-3xl"}`}>
      {/* ---------- Persona bar ---------- */}
      <section aria-label="Persona" className="border-b border-line bg-surface/80 px-4 py-2.5 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-full text-xs font-medium text-ink-3 sm:w-auto">Act as</span>
          <div className="-mx-1 flex min-w-0 max-w-full flex-1 gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]">
            {PERSONAS.map((p) => {
              const active = persona.key === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  ref={active ? (el) => el?.scrollIntoView?.({ block: "nearest", inline: "nearest" }) : undefined}
                  aria-pressed={active}
                  onClick={() => choosePersona(p)}
                  className={`press flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-left text-sm ${
                    active ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface hover:border-brand/60"
                  }`}
                >
                  <span className="font-semibold">{p.name}</span>
                  <span className={`text-[11px] ${active ? "opacity-85" : "text-ink-3"}`}>
                    {ROLE_LABEL[p.role]}
                    {p.key === "karan" ? " (family)" : ""} · {p.id}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={persona.key === "custom"}
              aria-expanded={customOpen}
              aria-controls="custom-persona"
              onClick={() => setCustomOpen((o) => !o)}
              className={`press flex min-h-10 shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-sm ${
                persona.key === "custom" ? "border-brand bg-brand text-brand-ink" : "border-dashed border-line bg-surface hover:border-brand/60"
              }`}
            >
              <Plus className="size-3.5" aria-hidden="true" /> {persona.key === "custom" ? `${persona.id}` : "Custom"}
            </button>
          </div>
        </div>
        <div className="reveal" data-open={customOpen}>
          <div>
            <form
              id="custom-persona"
              className="flex flex-wrap items-end gap-2 pt-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                const id = customId.trim();
                if (id) choosePersona(customPersona(id, customRole));
              }}
            >
              <label className="text-xs text-ink-2">
                User ID
                <input
                  value={customId}
                  onChange={(e) => setCustomId(e.target.value)}
                  placeholder="e.g. CU-10042"
                  className="mt-1 block h-9 w-36 rounded-md border border-line bg-surface px-2 font-mono text-sm"
                  tabIndex={customOpen ? 0 : -1}
                />
              </label>
              <label className="text-xs text-ink-2">
                Role
                <select
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value as Role)}
                  className="mt-1 block h-9 rounded-md border border-line bg-surface px-2 text-sm"
                  tabIndex={customOpen ? 0 : -1}
                >
                  <option value="customer">Customer</option>
                  <option value="claims_executive">Claims Executive</option>
                  <option value="claims_manager">Claims Manager</option>
                </select>
              </label>
              <button type="submit" className="press btn btn-primary h-9" tabIndex={customOpen ? 0 : -1}>
                Use this ID
              </button>
            </form>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-ink-2">
            Acting as <strong className="text-ink">{persona.name ? `${persona.name} · ` : ""}{ROLE_LABEL[persona.role]}</strong>{" "}
            <span className="font-mono text-ink-3">{persona.id}</span>
          </span>
          {persona.role === "claims_manager" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-violet/30 bg-violet-soft px-2 py-0.5 font-medium text-violet">
              <Eye className="size-3.5" aria-hidden="true" /> Manager view: restricted data visible
            </span>
          )}
          {staff && <span className="hidden text-ink-3 sm:inline">Contact details are masked.</span>}
          <div className="ml-auto flex items-center gap-2">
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
              className={`press inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 ${
                speakAnswers ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink-2"
              }`}
            >
              {speakAnswers ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
              Speak answers
            </button>
            <button type="button" onClick={newConversation} className="press btn min-h-9" title={convId ? `Conversation ${convId.slice(0, 8)}` : undefined}>
              New<span className="hidden sm:inline"> conversation</span>
            </button>
          </div>
        </div>
      </section>

      <div className={`flex min-h-0 flex-1 ${staff ? "lg:grid lg:grid-cols-[minmax(0,1fr)_400px]" : ""}`}>
        {/* ---------- Thread + composer ---------- */}
        <section aria-label="Conversation" className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 px-4 py-5" aria-live="polite" aria-relevant="additions">
            {entries.length === 0 && (
              <div className="enter mx-auto max-w-2xl py-6 text-center sm:py-10">
                <span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand" aria-hidden="true">
                  <Sparkles className="size-6" />
                </span>
                <h1 className="text-balance text-2xl font-semibold tracking-tight sm:text-[28px]">
                  {staff ? "What do you need to check?" : `Hi${persona.name ? " " + persona.name : ""}! How can we help with your claim?`}
                </h1>
                <p className="mx-auto mt-2 max-w-md text-pretty text-ink-2">
                  {staff
                    ? "Every number comes with the clause behind it."
                    : "Ask in your own words, in English or Hinglish. We'll show you exactly which part of your policy the answer comes from."}
                </p>
                <ul className={`mt-6 grid gap-2 text-left ${staff ? "sm:grid-cols-2" : ""}`} aria-label="Suggested questions">
                  {persona.suggestions.map((q) => (
                    <li key={q}>
                      <button
                        type="button"
                        onClick={() => send(q, false)}
                        className={`press w-full rounded-xl border border-line bg-surface px-4 text-left hover:border-brand/60 hover:bg-brand-soft/40 ${
                          staff ? "py-3 text-sm" : "min-h-14 py-3.5 text-base"
                        }`}
                      >
                        {q}
                      </button>
                    </li>
                  ))}
                </ul>
                {!rec.supported && (
                  <p className="mt-4 text-xs text-ink-3">Voice questions need Chrome or Edge. You can always type.</p>
                )}
              </div>
            )}

            {entries.map((e, idx) => {
              const n = entries.slice(0, idx + 1).filter((x) => x.status === "done").length;
              return (
                <div key={e.id} className="space-y-3">
                  <div className="enter ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-navy px-4 py-2.5 text-[15px] text-white dark:bg-surface-2 dark:text-ink">
                    {e.fromVoice && (
                      <span className="mb-0.5 flex items-center gap-1 text-[11px] uppercase tracking-wide opacity-70">
                        <Mic className="size-3" aria-hidden="true" /> Spoken
                      </span>
                    )}
                    {e.question}
                  </div>
                  {e.status === "loading" && <LoadingCard startedAt={e.startedAt} />}
                  {e.status === "error" && e.error && (
                    <ErrorCard kind={e.error.kind} message={e.error.message} onRetry={() => send(e.question, e.fromVoice, e.id)} />
                  )}
                  {e.status === "done" && e.data && (
                    <AnswerCard
                      n={n}
                      data={e.data}
                      staff={staff}
                      selected={selectedId === e.id}
                      speaking={synth.speakingId === e.id}
                      canSpeak={synth.supported}
                      onSelect={() => setSelectedId(e.id)}
                      onWhy={() => onWhy(e.id)}
                      onSpeak={() => synth.speak(e.id, (e.data!.refused ? "I can't share that. " : "") + (e.data!.answer || ""))}
                      onStopSpeak={synth.cancel}
                      onCite={(src) => onCite(e.id, src)}
                      suggestions={persona.suggestions}
                      onAsk={(q) => send(q, false)}
                    />
                  )}
                </div>
              );
            })}
            <div ref={threadEnd} />
          </div>

          {/* ---------- Composer ---------- */}
          <form
            className="sticky bottom-0 border-t border-line bg-bg/90 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur"
            onSubmit={(e) => {
              e.preventDefault();
              send(input, false);
            }}
          >
            <div
              className={`flex items-end gap-2 rounded-2xl border bg-surface p-1.5 pl-3 shadow-sm transition-colors duration-200 focus-within:border-brand ${
                rec.listening ? "border-red/60" : "border-line"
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
                placeholder={
                  rec.listening ? "Listening…" : staff ? "Ask about a claim, a clause or a garage…" : "Ask about your claim, in English or Hinglish…"
                }
                className="max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-base outline-none placeholder:text-ink-3 focus-visible:outline-none sm:text-[15px]"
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
                title={rec.supported ? "Ask by voice (English or Hinglish)" : "Voice input isn't supported in this browser"}
                className={`press grid size-11 shrink-0 place-items-center rounded-xl ${
                  rec.listening ? "pulse-ring bg-red text-white" : "bg-surface-2 text-ink-2 hover:text-brand"
                } ${!rec.supported ? "opacity-60" : ""}`}
              >
                {rec.supported ? <Mic className="size-5" aria-hidden="true" /> : <MicOff className="size-5" aria-hidden="true" />}
              </button>
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send question"
                className="press grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-brand-ink disabled:opacity-40"
              >
                <SendHorizontal className="size-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[11px] text-ink-3" aria-live="polite">
              {toast ||
                (rec.listening
                  ? "Listening… speak your question. It sends when you stop."
                  : busy
                    ? "Working on your answer…"
                    : "Enter to send · Shift+Enter for a new line · tap the mic to speak")}
            </p>
          </form>
        </section>

        {/* ---------- Side panel (staff) ---------- */}
        {staff && (
          <>
            <aside aria-label="Evidence and trace" className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] border-l border-line bg-surface lg:block">
              {panel}
            </aside>
            {drawerOpen && (
              <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Answer details">
                <button type="button" aria-label="Close details" className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
                <div className="enter absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-hidden rounded-t-2xl bg-surface shadow-xl sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[420px] sm:rounded-none">
                  {panel}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      {staff && doneCount > 0 && (
        <span className="sr-only" aria-live="polite">
          {doneCount} answers in this conversation
        </span>
      )}
    </div>
  );
}
