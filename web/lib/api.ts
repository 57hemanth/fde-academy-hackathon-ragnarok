// API client. Same-origin in production; "/__api" (proxied, see next.config.ts) in dev.
// NEXT_PUBLIC_API_BASE overrides both, e.g. a backend URL that allows CORS.
export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE ?? (process.env.NODE_ENV === "development" ? "/__api" : "")
).replace(/\/$/, "");

export type Role = "customer" | "claims_executive" | "claims_manager";

export interface WorksheetRow {
  part?: string;
  material?: string;
  part_cost?: number | string;
  rate?: number | string;
  after_depreciation?: number | string;
  labour?: number | string;
  clause?: string;
}
export interface Worksheet {
  wording_version?: string;
  vehicle_age_months?: number;
  rows?: WorksheetRow[];
  subtotal?: number;
  deductibles?: { name?: string; amount?: number; clause?: string }[];
  total_loss?: boolean;
  payable?: number;
  notes?: string[];
}
export interface Evidence {
  cite: string;
  text?: string;
  status?: string;
  effective?: string;
}
export interface AskResponse {
  answer: string;
  value?: unknown;
  sources?: string[];
  refused?: boolean;
  trace_id?: string;
  conversation_id?: string;
  worksheet?: Worksheet | null;
  flags?: string[];
  next_steps?: string[];
  evidence?: Evidence[];
  grounding?: { score?: number; checked?: number; missing?: string[]; passed?: boolean } | null;
}
export interface TraceStep {
  type?: "llm" | "tool" | "guard" | string;
  name?: string;
  args?: Record<string, unknown>;
  summary?: string;
  agent?: string;
  ms?: number | string;
  tokens_in?: number | string;
  tokens_out?: number | string;
}
export interface Trace {
  steps?: TraceStep[];
  latency_ms?: number;
  models_used?: string[] | string;
  prompt_version?: string;
  [k: string]: unknown;
}
export interface DocRecord {
  file: string;
  rel?: string;
  kind?: string;
  modality?: string;
  doc_type?: string;
  title?: string;
  version?: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
  status?: string;
  status_reason?: string;
  acl?: string;
  region?: string | null;
  number?: string | null;
  legibility?: number | null;
  chunks?: number;
}
export interface Health {
  ok: boolean;
  documents?: number;
  chunks?: number;
  unreadable?: string[];
}

export class ApiError extends Error {
  kind: "timeout" | "network" | "http";
  status?: number;
  constructor(kind: ApiError["kind"], message: string, status?: number) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 90_000, outer?: AbortSignal): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort("timeout"), timeoutMs);
  const onOuter = () => ctrl.abort("cancelled");
  outer?.addEventListener("abort", onOuter);
  try {
    const res = await fetch(API_BASE + path, { ...init, signal: ctrl.signal });
    if (!res.ok) {
      let detail = "";
      try {
        const j = await res.json();
        detail = typeof j.detail === "string" ? j.detail : "";
      } catch {}
      throw new ApiError("http", detail || `The server answered with status ${res.status}.`, res.status);
    }
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (ctrl.signal.aborted) throw new ApiError("timeout", String(ctrl.signal.reason || "timeout"));
    throw new ApiError("network", "Network error");
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener("abort", onOuter);
  }
}

export function ask(
  body: { question: string; user: { id: string; role: Role }; conversation_id: string | null; debug: boolean },
  signal?: AbortSignal,
) {
  return request<AskResponse>(
    "/ask",
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    90_000,
    signal,
  );
}
export const getTrace = (id: string) => request<Trace>("/trace/" + encodeURIComponent(id), undefined, 20_000);
export const getDocuments = () => request<DocRecord[]>("/documents", undefined, 30_000);
export const getHealth = () => request<Health>("/health", undefined, 20_000);
