"use client";

import { useEffect, useMemo, useState } from "react";
import { AudioLines, FileImage, FileSpreadsheet, FileText, FileType, RefreshCw, Search, Table } from "lucide-react";
import { ApiError, getDocuments, getHealth, type DocRecord, type Health } from "@/lib/api";
import { fmtDate } from "@/lib/format";

export const STATUS_META: Record<string, { label: string; cls: string; dot: string; hint: string }> = {
  in_force: { label: "In force", cls: "bg-green-soft text-green", dot: "bg-green", hint: "Used for answers" },
  reference: { label: "Reference", cls: "bg-accent-soft text-accent-fg", dot: "bg-accent", hint: "Used as supporting data" },
  superseded: { label: "Superseded", cls: "bg-amber-soft text-amber", dot: "bg-amber", hint: "Replaced by a newer version" },
  withdrawn: { label: "Withdrawn", cls: "bg-amber-soft text-amber", dot: "bg-amber", hint: "Withdrawn by a later notice" },
  lapsed: { label: "Lapsed", cls: "bg-amber-soft text-amber", dot: "bg-amber", hint: "No longer effective" },
  future: { label: "Future", cls: "bg-surface-3 text-ink-2", dot: "bg-ink-3", hint: "Not yet effective" },
  proposed: { label: "Proposed", cls: "bg-surface-3 text-ink-2", dot: "bg-ink-3", hint: "Not approved" },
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

const GROUPS: { key: string; label: string; test: (d: DocRecord) => boolean }[] = [
  { key: "all", label: "All", test: () => true },
  { key: "in_force", label: "In force", test: (d) => d.status === "in_force" },
  { key: "reference", label: "Reference", test: (d) => d.status === "reference" },
  { key: "out", label: "Kept out", test: (d) => !["in_force", "reference", "unreadable"].includes(d.status || "") },
  { key: "unreadable", label: "Unreadable", test: (d) => d.status === "unreadable" },
];

export default function DocumentHealth() {
  const [docs, setDocs] = useState<DocRecord[] | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [group, setGroup] = useState<string>("all");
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
    const m: Record<string, number> = {};
    for (const d of docs || []) m[d.modality || "unknown"] = (m[d.modality || "unknown"] || 0) + 1;
    const g: Record<string, number> = {};
    for (const G of GROUPS) g[G.key] = (docs || []).filter(G.test).length;
    return { m, g };
  }, [docs]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const G = GROUPS.find((x) => x.key === group) || GROUPS[0];
    return (docs || []).filter(
      (d) =>
        G.test(d) &&
        (modality === "all" || d.modality === modality) &&
        (!needle || `${d.file} ${d.title} ${d.doc_type} ${d.status_reason}`.toLowerCase().includes(needle)),
    );
  }, [docs, group, modality, q]);

  const totalChunks = health?.chunks ?? (docs || []).reduce((a, d) => a + (d.chunks || 0), 0);
  const reload = () => {
    setDocs(null);
    setErr(null);
    setNonce((n) => n + 1);
  };
  const th = "sticky top-0 z-10 border-b border-line bg-surface-2 px-3 py-2 text-left text-[12px] font-medium text-ink-3";

  return (
    <main className="min-h-0 flex-1 overflow-y-auto scroll-thin">
      <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-semibold tracking-[-0.01em]">Documents</h1>
            <p className="mt-1 max-w-2xl text-[14px] text-ink-2">
              Every file in the data room, how it was read, and whether it may be used in answers. Only in-force and reference documents are used.
            </p>
          </div>
          <button type="button" className="press btn" onClick={reload}>
            <RefreshCw className="size-3.5" aria-hidden="true" /> Refresh
          </button>
        </div>

        {err && (
          <div role="alert" className="mt-6 flex items-start gap-3 rounded-lg border border-line bg-surface p-4">
            <div className="flex-1">
              <p className="text-[14px] font-medium">Couldn&apos;t load documents</p>
              <p className="mt-0.5 text-[13px] text-ink-2">{err}</p>
            </div>
            <button type="button" className="press btn" onClick={reload}>
              Retry
            </button>
          </div>
        )}

        {!docs && !err && (
          <div className="mt-6 space-y-3" role="status" aria-label="Loading documents">
            <div className="skeleton h-[74px] rounded-lg" />
            <div className="skeleton h-9 w-2/3 rounded-md" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton h-12 rounded-md" />
            ))}
          </div>
        )}

        {docs && (
          <div className="enter">
            <dl className="mt-6 grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface sm:grid-cols-4 sm:divide-x sm:divide-line">
              {[
                { k: "Files", v: docs.length, sub: `${Object.keys(counts.m).length} reading methods` },
                { k: "Used in answers", v: counts.g.in_force + counts.g.reference, sub: `${counts.g.in_force} in force · ${counts.g.reference} reference` },
                { k: "Kept out", v: counts.g.out, sub: "Draft, superseded, lapsed, other insurer" },
                { k: "Searchable passages", v: totalChunks, sub: `${counts.g.unreadable} unreadable, flagged` },
              ].map((c, i) => (
                <div key={c.k} className={`px-4 py-3 ${i < 2 ? "border-b border-line sm:border-b-0" : ""} ${i % 2 === 0 ? "border-r border-line sm:border-r-0" : ""}`}>
                  <dt className="text-[12px] text-ink-3">{c.k}</dt>
                  <dd className="tabular mt-0.5 text-[20px] font-semibold tracking-[-0.01em]">{c.v.toLocaleString("en-IN")}</dd>
                  <dd className="truncate text-[12px] text-ink-3" title={c.sub}>
                    {c.sub}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <div role="radiogroup" aria-label="Status" className="flex max-w-full overflow-x-auto rounded-lg border border-line bg-surface-2 p-0.5 scroll-thin">
                {GROUPS.map((G) => (
                  <button
                    key={G.key}
                    type="button"
                    role="radio"
                    aria-checked={group === G.key}
                    onClick={() => setGroup(G.key)}
                    className={`press flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium ${
                      group === G.key ? "bg-surface text-ink shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-ink-2 hover:text-ink"
                    }`}
                  >
                    {G.label}
                    <span className="tabular text-[12px] font-normal text-ink-3">{counts.g[G.key]}</span>
                  </button>
                ))}
              </div>
              <label className="sr-only" htmlFor="doc-mod">
                How it was read
              </label>
              <select id="doc-mod" value={modality} onChange={(e) => setModality(e.target.value)} className="field h-9 w-auto">
                <option value="all">All formats</option>
                {Object.entries(counts.m).map(([m, n]) => (
                  <option key={m} value={m}>
                    {modFor(m).label} ({n})
                  </option>
                ))}
              </select>
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
                <label htmlFor="doc-q" className="sr-only">
                  Search documents
                </label>
                <input id="doc-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search file, title or reason" className="field h-9 pl-8" />
              </div>
              <p className="tabular ml-auto text-[12px] text-ink-3" aria-live="polite">
                {filtered.length} of {docs.length}
              </p>
            </div>

            <div className="mt-3 hidden rounded-lg border border-line bg-surface lg:block">
              <table className="tabular w-full border-separate border-spacing-0 text-[13px]">
                <caption className="sr-only">Documents in the data room</caption>
                <thead>
                  <tr>
                    <th scope="col" className={`${th} rounded-tl-lg`}>Document</th>
                    <th scope="col" className={th}>Format</th>
                    <th scope="col" className={th}>Status</th>
                    <th scope="col" className={th}>Effective</th>
                    <th scope="col" className={th}>Access</th>
                    <th scope="col" className={`${th} text-right`}>Passages</th>
                    <th scope="col" className={`${th} rounded-tr-lg text-right`}>Legibility</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d, i) => {
                    const m = metaFor(d.status);
                    const mod = modFor(d.modality);
                    const td = `px-3 py-2.5 align-top ${i > 0 ? "border-t border-line" : ""}`;
                    return (
                      <tr key={d.rel || d.file} className="transition-colors duration-150 hover:bg-surface-2/70">
                        <td className={`${td} max-w-[380px]`}>
                          <div className="font-medium text-ink">{(d.title || d.file).replace(/^#+\s*/, "")}</div>
                          <div className="truncate font-mono text-[11px] text-ink-3" title={d.rel || d.file}>
                            {d.rel || d.file}
                          </div>
                        </td>
                        <td className={`${td} whitespace-nowrap text-ink-2`}>
                          <span className="inline-flex items-center gap-1.5">
                            <mod.Icon className="size-3.5 text-ink-3" aria-hidden="true" /> {mod.label}
                          </span>
                        </td>
                        <td className={td}>
                          <span className={`chip border-transparent ${m.cls}`}>
                            <span className="chip-dot" aria-hidden="true" /> {m.label}
                          </span>
                          {(d.status_reason || m.hint) && <p className="mt-1 max-w-[260px] text-[12px] text-ink-3">{d.status_reason || m.hint}</p>}
                        </td>
                        <td className={`${td} whitespace-nowrap text-ink-2`}>
                          {fmtDate(d.effective_from) || "—"}
                          {d.effective_to ? <span className="text-ink-3"> → {fmtDate(d.effective_to)}</span> : ""}
                        </td>
                        <td className={`${td} text-ink-2`}>{d.acl || "—"}</td>
                        <td className={`${td} text-right text-ink-2`}>{d.chunks ?? "—"}</td>
                        <td className={`${td} text-right`}>
                          <Legibility v={d.legibility} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface lg:hidden">
              {filtered.map((d) => {
                const m = metaFor(d.status);
                const mod = modFor(d.modality);
                return (
                  <li key={d.rel || d.file} className="p-3">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-medium">{(d.title || d.file).replace(/^#+\s*/, "")}</p>
                        <p className="truncate font-mono text-[11px] text-ink-3">{d.rel || d.file}</p>
                      </div>
                      <span className={`chip shrink-0 border-transparent ${m.cls}`}>
                        <span className="chip-dot" aria-hidden="true" />
                        {m.label}
                      </span>
                    </div>
                    {(d.status_reason || m.hint) && <p className="mt-1.5 text-[13px] text-ink-2">{d.status_reason || m.hint}</p>}
                    <p className="tabular mt-1 text-[12px] text-ink-3">
                      {mod.label} · {d.chunks ?? 0} passages
                      {d.legibility != null ? ` · ${Math.round(d.legibility * 100)}% legible` : ""}
                      {d.effective_from ? ` · from ${fmtDate(d.effective_from)}` : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
            {filtered.length === 0 && <p className="mt-6 text-center text-[13px] text-ink-3">No documents match these filters.</p>}
          </div>
        )}
      </div>
    </main>
  );
}

function Legibility({ v }: { v?: number | null }) {
  if (v == null) return <span className="text-ink-3">—</span>;
  const pct = Math.round(v * 100);
  const color = pct >= 90 ? "bg-green" : pct >= 60 ? "bg-amber" : "bg-red";
  return (
    <span className="inline-flex items-center gap-2" title={`${pct}% legible`}>
      <span className="h-1 w-10 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
        <span className={`block h-full ${color}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="w-9 text-[12px] text-ink-2">{pct}%</span>
    </span>
  );
}
