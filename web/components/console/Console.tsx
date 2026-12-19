"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Mic, MicOff, Square, Volume2, VolumeX } from "lucide-react";
import { ApiError, ask, getTrace } from "@/lib/api";
import { newId } from "@/lib/format";
import { displayName, isStaffRole } from "@/lib/personas";
import { useRecognition, useSynthesis } from "@/lib/speech";
import { useWorkspace, type Entry } from "@/components/shell/Workspace";
import AnswerCard from "./AnswerCard";
import { ErrorCard, LoadingCard } from "./StatusCards";
import type { TraceState } from "./TraceTimeline";

export default function Console() {
  const { persona, active, updateConversation, epoch } = useWorkspace();
  const staff = isStaffRole(persona.role);
  const entries = active?.entries || [];
  const busy = entries.some((e) => e.status === "loading");

  const [input, setInput] = useState("");
  const [speakAnswers, setSpeakAnswers] = useState(false);
  const [toast, setToast] = useState("");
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
      if (e.key === "Escape") synth.cancel();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [synth]);

  const autosize = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 168) + "px";
  };
  useEffect(() => autosize(inputRef.current), [input]);

  const cancel = () => abortRef.current?.abort();
  const helpItems = persona.actions.map((a) => ({ title: a.title, q: a.q }));

  const toggleSpeak = () => {
    if (!synth.supported) return showToast("Reading answers aloud isn't supported in this browser.");
    setSpeakAnswers((s) => {
      if (s) synth.cancel();
      return !s;
    });
  };
  const examples = persona.actions.slice(0, 3);

  return (
    <div className="flex min-h-0 flex-1">
      <section aria-label="Assistant" className="flex min-w-0 flex-1 flex-col">
        {/* ---------- Thread ---------- */}
        <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto scroll-thin" aria-live="polite" aria-relevant="additions">
          <div className="mx-auto w-full max-w-[760px] px-4 py-6 sm:py-8">
            {entries.length === 0 && (
              <div className="enter pt-6 sm:pt-14">
                <h2 className="font-display text-[34px] leading-[1.1] text-ink sm:text-[44px]">
                  {staff ? "Ask about a claim, a clause or a garage." : "Ask about your claim."}
                </h2>
                <div className="mt-8 grid gap-2.5 sm:grid-cols-3">
                  {examples.map((a) => (
                    <button
                      key={a.title}
                      type="button"
                      onClick={() => send(a.q, false)}
                      className="press group flex min-h-[112px] flex-col items-start rounded-xl border border-line bg-surface p-4 text-left shadow-card transition-[border-color,transform] duration-150 hover:-translate-y-px hover:border-line-strong"
                    >
                      <span className="text-[15px] font-medium text-ink">{a.title}</span>
                      <span className="mt-1.5 line-clamp-3 text-[13px] leading-snug text-ink-3">{a.q}</span>
                    </button>
                  ))}
                </div>
                {!rec.supported && <p className="mt-4 text-[12px] text-ink-3">Voice questions need Chrome or Edge. You can always type.</p>}
              </div>
            )}

            <div className="space-y-4">
              {entries.map((e) => (
                <div key={e.id} id={"entry-" + e.id} className="scroll-mt-4">
                  {e.status === "loading" && (
                    <div className="space-y-2">
                      <p className="px-1 text-[14px] text-ink-2">{e.question}</p>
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
                      speaking={synth.speakingId === e.id}
                      canSpeak={synth.supported}
                      trace={traces[e.id] || { status: "idle" }}
                      onLoadTrace={() => loadTrace(e.id, e.data?.trace_id)}
                      onRetryTrace={() => loadTrace(e.id, e.data?.trace_id, true)}
                      onSpeak={() => synth.speak(e.id, (e.data!.refused ? "I can't share that. " : "") + (e.data!.answer || ""))}
                      onStopSpeak={synth.cancel}
                      helpItems={helpItems}
                      onAsk={(q) => send(q, false)}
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
              className={`flex items-end gap-1 rounded-2xl border bg-surface p-1.5 pl-4 shadow-card transition-[border-color,box-shadow] duration-150 focus-within:border-line-strong focus-within:shadow-pop ${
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
                placeholder={rec.listening ? "Listening…" : staff ? "Ask about a claim, a clause or a garage" : "Ask about your claim"}
                className="max-h-[168px] min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-6 outline-none placeholder:text-ink-3 focus-visible:outline-none"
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
            <div className="mt-1.5 flex min-h-8 items-center gap-3 px-1">
              <button
                type="button"
                role="switch"
                aria-checked={speakAnswers}
                onClick={toggleSpeak}
                className={`press inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12px] ${speakAnswers ? "bg-accent-soft text-accent-fg" : "text-ink-3 hover:text-ink"}`}
              >
                {speakAnswers ? <Volume2 className="size-3.5" aria-hidden="true" /> : <VolumeX className="size-3.5" aria-hidden="true" />}
                Read aloud {speakAnswers ? "on" : "off"}
              </button>
              <p className="ml-auto hidden truncate text-[11px] text-ink-3 sm:block" aria-live="polite">
                {toast || (
                  <>
                    <kbd className="font-sans">Enter</kbd> to send · <kbd className="font-sans">Shift Enter</kbd> for a new line
                  </>
                )}
              </p>
            </div>
            {toast && <p className="mt-1.5 px-1 text-[12px] text-ink-2 sm:hidden">{toast}</p>}
          </div>
        </form>
      </section>

    </div>
  );
}
