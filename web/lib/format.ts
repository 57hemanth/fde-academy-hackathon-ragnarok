import type { AskResponse, Evidence } from "./api";

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const isNum = (v: unknown): v is number => typeof v === "number" && isFinite(v);
export const money = (n: unknown) => (isNum(n) ? inr(n) : n == null || n === "" ? "—" : String(n));

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "c-" + Date.now().toString(36) + Math.random().toString(36).slice(2);

/** Value pill text: money in Indian grouping, other values as-is. */
export function fmtValue(v: unknown, answer?: string): string | null {
  if (v == null || v === "") return null;
  if (isNum(v)) {
    return /₹|\brs\b|inr|rupee|reimburs|payable|owe|\bpay|amount|cost|limit/i.test(answer || "") ? inr(v) : v.toLocaleString("en-IN");
  }
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "string") {
    const m = v.match(/^\s*(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)\s*(?:\/-)?\s*$/i);
    if (m) return inr(parseFloat(m[1].replace(/,/g, "")));
    const t = v.replace(/_/g, " ").trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  if (Array.isArray(v)) return v.map((x) => fmtValue(x, answer)).filter(Boolean).join(", ") || null;
  return null; // objects are shown in the worksheet / details, not the pill
}

/** Strip light markdown for speech / clipboard. */
export const plain = (t: string) =>
  String(t || "")
    .replace(/\*\*|__|`|#+\s/g, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

/** Text tuned for speechSynthesis: ₹ read as rupees, Indian digits kept intact. */
export function speechText(t: string) {
  return plain(t)
    .replace(/₹\s?([\d,]+(?:\.\d+)?)/g, (_, n) => `${n.replace(/,/g, "")} rupees`)
    .replace(/₹/g, "rupees ")
    .replace(/\bRs\.?\s?([\d,]+)/gi, (_, n) => `${n.replace(/,/g, "")} rupees`)
    .replace(/\bCL-(\d\d)-(\d+)/g, "claim $1 $2");
}

/** Friendly label for customers: "01_Policy_Wording_Private_Car_v4.pdf, clause C8" -> "Policy wording v4 · clause C8". */
export function friendlySource(s: string) {
  const str = String(s);
  const db = str.match(/^database:\s*([a-z_ ]+)/i);
  if (db) return /claim/i.test(db[1]) ? "Your claim record" : `LaneSure records · ${db[1].trim().replace(/_/g, " ")}`;
  const cut = str.search(/#|::|§|,\s/);
  const rawDoc = cut >= 0 ? str.slice(0, cut) : str;
  const frag = cut >= 0 ? str.slice(cut).replace(/^(#|::|§|,\s*)/, "").trim() : "";
  let doc = rawDoc.replace(/\.(md|pdf|txt|json|csv|docx?|xlsx?|png|jpe?g|mp3|wav|m4a)$/i, "").replace(/^\d+[_-]/, "");
  doc = doc.replace(/[_-]+/g, " ").replace(/\bPrivate Car\b/i, "").replace(/\s+/g, " ").trim();
  doc = doc
    .split(" ")
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : /^[A-Z0-9]{2,}$/.test(w) || /\d/.test(w) ? w : w.toLowerCase()))
    .join(" ");
  if (frag) return `${doc} · ${frag.replace(/^Clause\b/, "clause")}`;
  const m = str.match(/\bclause\s*([A-Z]{1,2}\d+(?:\.\d+)*)\b/i);
  return m ? `${doc} · clause ${m[1]}` : doc;
}

export function findEvidence(data: AskResponse, src: string): Evidence | undefined {
  const ev = data.evidence || [];
  return ev.find((e) => e.cite === src) || ev.find((e) => e.cite && (src.includes(e.cite) || e.cite.includes(src)));
}

/** Tiny safe markdown (escaped): paragraphs, one level of nested lists, **bold**, `code`. */
export function md(text: string) {
  const esc = (x: string) =>
    x.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const inline = (x: string) =>
    esc(x)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  const out: string[] = [];
  const lines = String(text || "").replace(/\r/g, "").split("\n");
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) out.push("<p>" + para.map(inline).join("<br>") + "</p>");
    para = [];
  };
  let i = 0;
  const itemRe = /^(\s*)([-*•]|\d+[.)])\s+(.*)$/;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      flushPara();
      i++;
      continue;
    }
    if (itemRe.test(line)) {
      flushPara();
      const baseIndent = line.match(itemRe)![1].length;
      const ordered = /\d/.test(line.match(itemRe)![2]);
      let html = ordered ? "<ol>" : "<ul>";
      let openLi = false;
      while (i < lines.length && itemRe.test(lines[i])) {
        const [, ind, , body] = lines[i].match(itemRe)!;
        if (ind.length > baseIndent && openLi) {
          const subOrdered = /^\s*\d/.test(lines[i]);
          let sub = subOrdered ? "<ol>" : "<ul>";
          while (i < lines.length && itemRe.test(lines[i]) && lines[i].match(itemRe)![1].length > baseIndent) {
            sub += "<li>" + inline(lines[i].match(itemRe)![3]) + "</li>";
            i++;
          }
          html += sub + (subOrdered ? "</ol>" : "</ul>");
          continue;
        }
        if (openLi) html += "</li>";
        html += "<li>" + inline(body);
        openLi = true;
        i++;
      }
      if (openLi) html += "</li>";
      out.push(html + (ordered ? "</ol>" : "</ul>"));
      continue;
    }
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) {
      flushPara();
      out.push("<p><strong>" + inline(h[1]) + "</strong></p>");
    } else para.push(line);
    i++;
  }
  flushPara();
  return out.join("");
}

/** "2026-10-01" -> "1 Oct 2026". Leaves anything else untouched. */
export function fmtDate(d?: string | null) {
  if (!d || d === "None") return "";
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(d);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${parseInt(m[3], 10)} ${months[parseInt(m[2], 10) - 1]} ${m[1]}`;
}

/** The part of a source after the document name, e.g. "clause C8", "Schedule A", "section 9.5". */
export function sourceFragment(src: string) {
  const s = String(src);
  const i = s.search(/,\s|#|::|§/);
  return i >= 0 ? s.slice(i).replace(/^(,\s*|#|::|§)/, "").trim() : "";
}

/** Document part of a source, prettified: "01_Policy_Wording_Private_Car_v4.pdf" -> "Policy Wording Private Car v4". */
export function sourceDoc(src: string) {
  const s = String(src);
  const i = s.search(/,\s|#|::|§/);
  const raw = i >= 0 ? s.slice(0, i) : s;
  if (/^database:/i.test(raw)) return raw.replace(/^database:\s*/i, "Record · ").replace(/_/g, " ");
  return raw
    .replace(/\.(md|pdf|txt|json|csv|docx?|xlsx?|png|jpe?g|mp3|wav|m4a)$/i, "")
    .replace(/^\d+[_-]/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

/**
 * Split an answer into a one-line verdict and the explanation. Also turns inline
 * "1) … 2) …" runs into a real list so the explanation scans.
 */
export function splitAnswer(answer: string): { verdict: string; body: string } {
  let text = String(answer || "").trim();
  if ((text.match(/(?:^|\s)\d\)\s/g) || []).length >= 2) text = text.replace(/(^|\s)(\d)\)\s/g, "\n$2. ");
  if (/^\s*([-*•]|\d+[.)])\s/.test(text) || text.length < 140) return { verdict: "", body: text };
  const m = text.match(/^([^\n]{20,220}?[.!?])(\s+)(?=[A-Z0-9₹"(])/);
  if (!m) return { verdict: "", body: text };
  return { verdict: m[1].trim(), body: text.slice(m[0].length).trim() };
}

/** Insert inline citation markers after the first mention of each cited fragment. */
export function withCitations(html: string, sources: string[]) {
  let out = html;
  sources.forEach((src, i) => {
    const frag = sourceFragment(src);
    if (!frag || frag.length < 3) return;
    const esc = frag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(\\b${esc})(?!\\w)(?!\\.\\d)(?![^<]*>)`, "i");
    if (!re.test(out)) return;
    out = out.replace(
      re,
      `$1<button type="button" class="cite" data-cite="${i}" aria-label="Source ${i + 1}">${i + 1}</button>`,
    );
  });
  return out;
}

/** Re-flow extracted clause text: keep paragraph breaks, join hard-wrapped lines. */
export const reflow = (t?: string) => String(t || "").replace(/\r/g, "").replace(/([^\n])\n(?!\n|\s*(?:[-*•]|\d+[.)]|[a-z]\)|\(?[ivx]+\))\s)/g, "$1 ").trim();
