"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ApiError, AskResponse } from "@/lib/api";
import { newId } from "@/lib/format";
import { PERSONAS, type Persona } from "@/lib/personas";

export type Entry = {
  id: string;
  question: string;
  fromVoice: boolean;
  startedAt: number;
  askedAt: number;
  status: "loading" | "done" | "error";
  data?: AskResponse;
  error?: { kind: ApiError["kind"]; message: string };
};

export type Conversation = {
  id: string; // local id
  serverId: string; // conversation_id sent to the API (may be replaced by the server's id)
  persona: Persona;
  entries: Entry[];
  createdAt: number;
};

export type ThemePref = "light" | "dark" | "system";

interface WorkspaceCtx {
  persona: Persona;
  conversations: Conversation[];
  active: Conversation | null;
  /** Starts a fresh conversation, optionally as another persona. */
  newConversation: (p?: Persona) => void;
  selectConversation: (id: string) => void;
  updateConversation: (id: string, fn: (c: Conversation) => Conversation) => void;
  theme: ThemePref;
  setTheme: (t: ThemePref) => void;
  /** Bumped whenever the active conversation changes, so in-flight requests can be cancelled. */
  epoch: number;
}

/** localStorage key for the demo account picked on /login/. */
export const PERSONA_KEY = "cg-persona";

const Ctx = createContext<WorkspaceCtx | null>(null);

export function useWorkspace() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useWorkspace outside provider");
  return c;
}

const makeConv = (p: Persona): Conversation => {
  const id = newId();
  return { id, serverId: id, persona: p, entries: [], createdAt: Date.now() };
};

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [persona, setPersona] = useState<Persona>(PERSONAS[0]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [theme, setThemeState] = useState<ThemePref>("system");
  const [epoch, setEpoch] = useState(0);
  const inited = useRef(false);

  // Client-only init: ?as= deep link, saved theme, first conversation.
  useEffect(() => {
    if (inited.current) return;
    inited.current = true;
    const params = new URLSearchParams(window.location.search);
    // ?as= deep link wins, then the account chosen on /login/, then Priya.
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(PERSONA_KEY);
    } catch {}
    const p = PERSONAS.find((x) => x.key === params.get("as")) || PERSONAS.find((x) => x.key === saved) || PERSONAS[0];
    const c = makeConv(p);
    /* eslint-disable react-hooks/set-state-in-effect -- URL and storage are only readable on the client */
    setPersona(p);
    setConversations([c]);
    setActiveId(c.id);
    try {
      const t = localStorage.getItem("cg-theme");
      if (t === "light" || t === "dark") setThemeState(t);
    } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const setTheme = useCallback((t: ThemePref) => {
    setThemeState(t);
    const root = document.documentElement;
    if (t === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", t);
    try {
      if (t === "system") localStorage.removeItem("cg-theme");
      else localStorage.setItem("cg-theme", t);
    } catch {}
  }, []);

  const convRef = useRef<Conversation[]>([]);
  useEffect(() => {
    convRef.current = conversations;
  }, [conversations]);

  const newConversation = useCallback(
    (p?: Persona) => {
      const who = p || persona;
      const cs = convRef.current;
      setPersona(who);
      setEpoch((e) => e + 1);
      // Reuse an empty conversation for the same persona instead of piling up blanks.
      const blank = cs.find((c) => c.entries.length === 0 && c.persona.key === who.key && c.persona.id === who.id);
      if (blank) {
        setActiveId(blank.id);
        return;
      }
      const c = makeConv(who);
      setConversations((list) => [c, ...list.filter((x) => x.entries.length > 0)]);
      setActiveId(c.id);
    },
    [persona],
  );

  const selectConversation = useCallback((id: string) => {
    const c = convRef.current.find((x) => x.id === id);
    if (c) setPersona(c.persona);
    setActiveId(id);
    setEpoch((e) => e + 1);
  }, []);

  const updateConversation = useCallback((id: string, fn: (c: Conversation) => Conversation) => {
    setConversations((cs) => cs.map((c) => (c.id === id ? fn(c) : c)));
  }, []);

  const active = conversations.find((c) => c.id === activeId) || null;

  const value = useMemo(
    () => ({ persona, conversations, active, newConversation, selectConversation, updateConversation, theme, setTheme, epoch }),
    [persona, conversations, active, newConversation, selectConversation, updateConversation, theme, setTheme, epoch],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
