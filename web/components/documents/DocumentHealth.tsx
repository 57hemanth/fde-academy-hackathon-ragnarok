"use client";

import { useEffect, useMemo, useState } from "react";
import { AudioLines, FileImage, FileSpreadsheet, FileText, FileType, RefreshCw, Search, Table } from "lucide-react";
import { ApiError, getDocuments, getHealth, type DocRecord, type Health } from "@/lib/api";

export const STATUS_META: Record<string, { label: string; cls: string; dot: string; hint: string }> = {
  in_force: { label: "In force", cls: "bg-green-soft text-green", dot: "bg-green", hint: "Used for answers" },
  reference: { label: "Reference", cls: "bg-brand-soft text-brand", dot: "bg-brand", hint: "Used as supporting data" },
  superseded: { label: "Superseded", cls: "bg-amber-soft text-amber", dot: "bg-amber", hint: "Replaced by a newer version" },
  withdrawn: { label: "Withdrawn", cls: "bg-amber-soft text-amber", dot: "bg-amber", hint: "Withdrawn by a later notice" },
  lapsed: { label: "Lapsed", cls: "bg-amber-soft text-amber", dot: "bg-amber", hint: "No longer effective" },
  future: { label: "Future", cls: "bg-violet-soft text-violet", dot: "bg-violet", hint: "Not yet effective" },
  proposed: { label: "Proposed", cls: "bg-violet-soft text-violet", dot: "bg-violet", hint: "Not approved" },
  draft: { label: "Draft", cls: "bg-surface-2 text-ink-2", dot: "bg-ink-3", hint: "Excluded from answers" },
  other_insurer: { label: "Other insurer", cls: "bg-surface-2 text-ink-2", dot: "bg-ink-3", hint: "Not LaneSure's wording" },
  unreadable: { label: "Unreadable", cls: "bg-red-soft text-red", dot: "bg-red", hint: "Could not be read reliably" },
};
const metaFor = (s?: string) =>
  STATUS_META[s || ""] || { label: (s || "other").replace(/_/g, " "), cls: "bg-surface-2 text-ink-2", dot: "bg-ink-3", hint: "" };

const MODALITY: Record<string, { label: string; Icon: typeof FileText }> = {
  text: { label: "PDF text", Icon: FileText },
  markdown: { label: "Markdown", Icon: FileType },
  ocr: { label: "OCR (scan)", Icon: FileImage },
  sheet: { label: "Spreadsheet", Icon: FileSpreadsheet },
  word: { label: "Word", Icon: FileText },
  csv: { label: "CSV", Icon: Table },
  audio: { label: "Audio transcript", Icon: AudioLines },
};
const modFor = (m?: string) => MODALITY[m || ""] || { label: m || "unknown", Icon: FileText };

export default function DocumentHealth() {
  const [docs, setDocs] = useState<DocRecord[] | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("all");
  const [modality, setModality] = useState<string>("all");
  const [q, setQ] = useState("");
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let live = true;
    Promise.all([getDocuments(), getHealth().catch(() => null)])
      .then(([d, h]) => {
        if (!live) return;
        setDocs(Array.isArray(d) ? d : []);
        setHealth(h);
        setErr(null);
      })
      .catch((e) => live && setErr(e instanceof ApiError ? (e.kind === "network" ? "Couldn't reach the service." : e.message) : "Error"));
    return () => {
      live = false;
    };
  }, [nonce]);

  const counts = useMemo(() => {
    const s: Record<string, number> = {};
    const m: Record<string, number> = {};
    for (const d of docs || []) {
      s[d.status || "other"] = (s[d.status || "other"] || 0) + 1;
      m[d.modality || "unknown"] = (m[d.modality || "unknown"] || 0) + 1;
    }
    return { s, m };
  }, [docs]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (docs || []).filter(
      (d) =>
        (status === "all" || d.status === status) &&
        (modality === "all" || d.modality === modality) &&
        (!needle || `${d.file} ${d.title} ${d.doc_type} ${d.status_reason}`.toLowerCase().includes(needle)),
    );
  }, [docs, status, modality, q]);

  const totalChunks = health?.chunks ?? (docs || []).reduce((a, d) => a + (d.chunks || 0), 0);
  const excluded = (docs || []).filter((d) => !["in_force", "reference"].includes(d.status || "")).length;

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Document health</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">
            How every file in the data room was read, and whether it may be used to answer. Only in-force and reference documents feed answers;
            everything else is kept out, with the reason shown.
          </p>
        </div>
        <button type="button" className="press btn ml-auto" onClick={() => { setDocs(null); setErr(null); setNonce((n) => n + 1); }}>
          <RefreshCw className="size-4" aria-hidden="true" /> Refresh
        </button>
      </div>

      {err && (
        <div role="alert" className="mt-6 rounded-xl border border-amber-line bg-amber-soft p-4 text-sm">
          <p className="font-semibold">Couldn&apos;t load documents</p>
          <p className="mt-1 text-ink-2">{err}</p>
          <button type="button" className="press btn btn-primary mt-3" onClick={() => { setErr(null); setNonce((n) => n + 1); }}>
            Try again
          </button>
        </div>
      )}

      {!docs && !err && (
        <div className="mt-6 space-y-3" role="status" aria-label="Loading documents">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="shimmer h-20 rounded-xl" />)}
          </div>
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="shimmer h-12 rounded-lg" />)}
        </div>
      )}

      {docs && (
        <div className="enter">
          <p className="mt-5 text-[15px] font-medium" aria-live="polite">
            {docs.length} files · {counts.s.unreadable || 0} unreadable · {counts.s.draft || 0} drafts excluded · {excluded} kept out of answers ·{" "}
            {totalChunks.toLocaleString("en-IN")} searchable passages
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { k: "Files ingested", v: docs.length, sub: `${Object.keys(counts.m).length} reading methods` },
              { k: "Used for answers", v: (counts.s.in_force || 0) + (counts.s.reference || 0), sub: `${counts.s.in_force || 0} in force · ${counts.s.reference || 0} reference` },
              { k: "Kept out", v: excluded, sub: "draft, lapsed, withdrawn, other insurer…" },
              { k: "Unreadable", v: counts.s.unreadable || 0, sub: (health?.unreadable || []).join(", ") || "flagged, never guessed", danger: true },
            ].map((c) => (
              <div key={c.k} className="rounded-xl border border-line bg-surface p-3">
                <dt className="text-xs text-ink-3">{c.k}</dt>
                <dd className={`tabular text-2xl font-semibold ${c.danger && c.v ? "text-red" : ""}`}>{c.v}</dd>
                <dd className="truncate text-[11px] text-ink-3" title={c.sub}>{c.sub}</dd>
              </div>
            ))}
          </dl>

          {/* Filters */}
          <div className="mt-6 space-y-3">
            <fieldset>
              <legend className="mb-1.5 text-xs font-medium text-ink-3">Status</legend>
              <div className="flex flex-wrap gap-1.5">
                {["all", ...Object.keys(counts.s).sort((a, b) => (counts.s[b] || 0) - (counts.s[a] || 0))].map((s) => {
                  const m = metaFor(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={status === s}
                      onClick={() => setStatus(s)}
                      className={`press inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] ${
                        status === s ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface hover:border-brand/60"
                      }`}
                    >
                      {s !== "all" && <span className={`size-2 rounded-full ${m.dot}`} aria-hidden="true" />}
                      {s === "all" ? "All" : m.label}
                      <span className="tabular text-ink-3">{s === "all" ? docs.length : counts.s[s]}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs font-medium text-ink-3">
                How it was read
                <select
                  value={modality}
                  onChange={(e) => setModality(e.target.value)}
                  className="mt-1 block h-9 rounded-md border border-line bg-surface px-2 text-sm text-ink"
                >
                  <option value="all">All methods ({docs.length})</option>
                  {Object.entries(counts.m).map(([m, n]) => (
                    <option key={m} value={m}>
                      {modFor(m).label} ({n})
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex-1 text-xs font-medium text-ink-3 sm:max-w-xs">
                Search
                <span className="relative mt-1 block">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-ink-3" aria-hidden="true" />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="File, title or reason"
                    className="block h-9 w-full rounded-md border border-line bg-surface pl-8 pr-2 text-sm text-ink"
                  />
                </span>
              </label>
              <p className="ml-auto text-xs text-ink-3" aria-live="polite">
                Showing {filtered.length} of {docs.length}
              </p>
            </div>
          </div>

          {/* Table (desktop) */}
          <div className="mt-4 hidden overflow-x-auto rounded-xl border border-line bg-surface md:block">
            <table className="tabular w-full border-collapse text-sm">
              <caption className="sr-only">Documents in the data room</caption>
              <thead className="bg-surface-2 text-left text-[11px] uppercase tracking-wide text-ink-3">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">Document</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Read as</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Status</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Effective</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Access</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Passages</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Legibility</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => {
                  const m = metaFor(d.status);
                  const mod = modFor(d.modality);
                  return (
                    <tr key={d.rel || d.file} className="border-t border-line align-top hover:bg-surface-2/60">
                      <td className="max-w-[420px] px-3 py-2.5">
                        <div className="font-medium">{d.title || d.file}</div>
                        <div className="truncate font-mono text-[11px] text-ink-3" title={d.rel || d.file}>
                          {d.rel || d.file}
                        </div>
                        <div className="text-[11px] text-ink-3">
                          {[d.doc_type, d.version, d.number, d.region].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-ink-2">
                        <span className="inline-flex items-center gap-1.5">
                          <mod.Icon className="size-4 text-ink-3" aria-hidden="true" /> {mod.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${m.cls}`}>
                          <span className={`size-1.5 rounded-full ${m.dot}`} aria-hidden="true" /> {m.label}
                        </span>
                        {(d.status_reason || m.hint) && <p className="mt-1 max-w-[260px] text-[12px] text-ink-3">{d.status_reason || m.hint}</p>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-ink-2">
                        {d.effective_from || "—"}
                        {d.effective_to ? ` → ${d.effective_to}` : ""}
                      </td>
                      <td className="px-3 py-2.5 text-[12px] text-ink-2">{d.acl || "—"}</td>
                      <td className="px-3 py-2.5 text-right">{d.chunks ?? "—"}</td>
                      <td className="px-3 py-2.5 text-right">
                        <Legibility v={d.legibility} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards (phone) */}
          <ul className="mt-4 space-y-2 md:hidden">
            {filtered.map((d) => {
              const m = metaFor(d.status);
              const mod = modFor(d.modality);
              return (
                <li key={d.rel || d.file} className="rounded-xl border border-line bg-surface p-3">
                  <div className="flex items-start gap-2">
                    <mod.Icon className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{d.title || d.file}</p>
                      <p className="truncate font-mono text-[11px] text-ink-3">{d.rel || d.file}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${m.cls}`}>{m.label}</span>
                  </div>
                  {(d.status_reason || m.hint) && <p className="mt-1.5 text-[13px] text-ink-2">{d.status_reason || m.hint}</p>}
                  <p className="tabular mt-1.5 text-[12px] text-ink-3">
                    {mod.label} · {d.chunks ?? 0} passages · legibility {d.legibility != null ? Math.round(d.legibility * 100) + "%" : "—"}
                    {d.effective_from ? ` · from ${d.effective_from}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
          {filtered.length === 0 && <p className="mt-6 text-center text-sm text-ink-3">No documents match these filters.</p>}
        </div>
      )}
    </main>
  );
}

function Legibility({ v }: { v?: number | null }) {
  if (v == null) return <span className="text-ink-3">—</span>;
  const pct = Math.round(v * 100);
  const color = pct >= 90 ? "bg-green" : pct >= 60 ? "bg-amber" : "bg-red";
  return (
    <span className="inline-flex items-center gap-2" title={`${pct}% legible`}>
      <span className="h-1.5 w-12 overflow-hidden rounded bg-surface-2" aria-hidden="true">
        <span className={`block h-full ${color}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="w-9 text-[12px]">{pct}%</span>
    </span>
  );
}
