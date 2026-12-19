import type { Worksheet as WS } from "@/lib/api";
import { isNum, money } from "@/lib/format";

const shortClause = (c?: string) =>
  (c || "")
    .replace(/^\d+_/, "")
    .replace(/\.(pdf|docx?|md|txt|xlsx?|csv)/i, "")
    .replace(/_/g, " ");

export default function Worksheet({ ws, staff }: { ws: WS; staff: boolean }) {
  const meta: string[] = [];
  if (ws.wording_version) meta.push(`Wording ${ws.wording_version}`);
  if (ws.vehicle_age_months != null) meta.push(`Vehicle age ${ws.vehicle_age_months} months`);
  const rows = ws.rows || [];
  return (
    <div>
      {(meta.length > 0 || ws.total_loss) && (
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-ink-3">
          {meta.join(" · ")}
          {ws.total_loss && <span className="rounded-full bg-amber-soft px-2 py-0.5 font-medium text-amber">Total loss</span>}
        </div>
      )}
      <div
        className="overflow-x-auto rounded-lg border border-line"
        tabIndex={0}
        role="region"
        aria-label="Assessment worksheet, scrollable"
      >
        <table className="tabular w-full min-w-[560px] border-collapse text-[13px]">
          <caption className="sr-only">Assessment worksheet</caption>
          <thead className="bg-surface-2 text-left text-[11px] uppercase tracking-wide text-ink-3">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">Part</th>
              <th scope="col" className="px-3 py-2 font-semibold">Material</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Part cost</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Dep.</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">After dep.</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Labour</th>
              {staff && <th scope="col" className="px-3 py-2 font-semibold">Clause</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-3 py-2 font-medium">{r.part ?? ""}</td>
                <td className="px-3 py-2 text-ink-2">{r.material ?? ""}</td>
                <td className="px-3 py-2 text-right">{money(r.part_cost)}</td>
                <td className="px-3 py-2 text-right text-ink-2">{r.rate ?? ""}</td>
                <td className="px-3 py-2 text-right">{money(r.after_depreciation)}</td>
                <td className="px-3 py-2 text-right">{money(r.labour)}</td>
                {staff && <td className="max-w-[220px] px-3 py-2 font-mono text-[11px] text-ink-3">{shortClause(r.clause)}</td>}
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-line">
            {ws.subtotal != null && (
              <tr>
                <td colSpan={5} className="px-3 py-1.5 text-ink-2">Subtotal</td>
                <td className="px-3 py-1.5 text-right font-medium">{money(ws.subtotal)}</td>
                {staff && <td />}
              </tr>
            )}
            {(ws.deductibles || []).map((d, i) => (
              <tr key={i}>
                <td colSpan={5} className="px-3 py-1.5 text-ink-2">Less: {d.name ?? "Deductible"}</td>
                <td className="px-3 py-1.5 text-right">−{isNum(d.amount) ? money(d.amount) : (d.amount ?? "—")}</td>
                {staff && <td className="px-3 py-1.5 font-mono text-[11px] text-ink-3">{shortClause(d.clause)}</td>}
              </tr>
            ))}
            {ws.payable != null && (
              <tr className="bg-brand-soft">
                <td colSpan={5} className="px-3 py-2 font-semibold">{staff ? "Payable" : "LaneSure pays"}</td>
                <td className="px-3 py-2 text-right text-[15px] font-semibold text-brand">{money(ws.payable)}</td>
                {staff && <td />}
              </tr>
            )}
          </tfoot>
        </table>
      </div>
      {!!ws.notes?.length && (
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-ink-3">
          {ws.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
