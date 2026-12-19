"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { speechText } from "./format";

/* ---------- Minimal typings for the Web Speech recognition API ---------- */
interface SRAlternative {
  transcript: string;
}
interface SRResult {
  isFinal: boolean;
  0: SRAlternative;
}
interface SREvent {
  resultIndex: number;
  results: ArrayLike<SRResult>;
}
interface SRInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SRCtor = new () => SRInstance;

function getSR(): SRCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const SR_ERRORS: Record<string, string> = {
  "not-allowed": "Microphone access was blocked. Allow it in your browser settings to ask by voice.",
  "service-not-allowed": "Voice input is blocked in this browser. Please type your question.",
  "no-speech": "We didn't hear anything. Tap the mic and try again.",
  "audio-capture": "No microphone was found.",
  network: "Voice recognition needs a network connection.",
};

/** Voice in: fills the composer with interim text, calls onFinal with the final transcript. */
export function useRecognition(opts: { onInterim: (t: string) => void; onFinal: (t: string) => void; onError: (m: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<SRInstance | null>(null);
  const optsRef = useRef(opts);
  useEffect(() => {
    optsRef.current = opts;
  });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run on the client
    setSupported(!!getSR());
    return () => recRef.current?.abort();
  }, []);

  const start = useCallback(() => {
    const SR = getSR();
    if (!SR) {
      optsRef.current.onError("Voice input isn't available in this browser. Try Chrome or Edge, or type your question.");
      return;
    }
    if (recRef.current) {
      recRef.current.stop();
      return;
    }
    const rec = new SR();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      optsRef.current.onInterim((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      if (e.error === "aborted") return;
      optsRef.current.onError(SR_ERRORS[e.error] || `Voice input stopped (${e.error}).`);
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      if (finalText.trim()) optsRef.current.onFinal(finalText.trim());
    };
    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      recRef.current = null;
      setListening(false);
    }
  }, []);

  const stop = useCallback(() => recRef.current?.stop(), []);
  return { supported, listening, start, stop };
}

/** Voice out: prefers an en-IN voice, reads ₹ as rupees. */
export function useSynthesis() {
  const [supported, setSupported] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature detection must run on the client
    setSupported(true);
    const load = () => (voicesRef.current = window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, []);

  const cancel = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, []);

  const speak = useCallback(
    (id: string, text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
      window.speechSynthesis.cancel();
      const vs = voicesRef.current.length ? voicesRef.current : window.speechSynthesis.getVoices();
      const voice =
        vs.find((v) => v.lang === "en-IN") ||
        vs.find((v) => /en[-_]IN/i.test(v.lang)) ||
        vs.find((v) => /hi[-_]IN/i.test(v.lang)) ||
        vs.find((v) => /^en/i.test(v.lang)) ||
        null;
      // Chrome cuts long utterances; speak sentence-sized chunks.
      const chunks = speechText(text)
        .split(/(?<=[.!?:])\s+|\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!chunks.length) return false;
      setSpeakingId(id);
      chunks.forEach((c, i) => {
        const u = new SpeechSynthesisUtterance(c);
        if (voice) u.voice = voice;
        u.lang = voice?.lang || "en-IN";
        u.rate = 1;
        if (i === chunks.length - 1) {
          u.onend = () => setSpeakingId((cur) => (cur === id ? null : cur));
          u.onerror = () => setSpeakingId((cur) => (cur === id ? null : cur));
        }
        window.speechSynthesis.speak(u);
      });
      return true;
    },
    [],
  );

  return { supported, speakingId, speak, cancel };
}
