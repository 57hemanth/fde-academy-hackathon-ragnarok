import type { Worksheet as WS } from "@/lib/api";
import { isNum, money } from "@/lib/format";

const shortClause = (c?: string) =>
  (c || "")
    .replace(/^\d+_/, "")
    .replace(/\.(pdf|docx?|md|txt|xlsx?|csv)/i, "")
    .replace(/_/g, " ")
    .replace(/Policy Wording Private Car /i, "Wording ")
    .replace(/\s*\(.*\)$/, "")
    .replace(/^Wording v\d+,\s*/i, "");

export default function Worksheet({ ws, staff }: { ws: WS; staff: boolean }) {
  const rows = ws.rows || [];
  const th = "whitespace-nowrap px-3 py-2 text-[12px] font-medium text-ink-3";
  return (
    <div>
      <div className="overflow-x-auto rounded-md border border-line scroll-thin" tabIndex={0} role="region" aria-label="Assessment worksheet">
        <table className="tabular w-full min-w-[600px] border-collapse text-[13px]">
          <caption className="sr-only">Assessment worksheet</caption>
          <thead className="bg-surface-2 text-left">
            <tr>
              <th scope="col" className={th}>Part</th>
              <th scope="col" className={th}>Material</th>
              <th scope="col" className={`${th} text-right`}>Part cost</th>
              <th scope="col" className={`${th} text-right`}>Dep.</th>
              <th scope="col" className={`${th} text-right`}>After dep.</th>
              <th scope="col" className={`${th} text-right`}>Labour</th>
              {staff && <th scope="col" className={th}>Clause</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const notPayable = /not payable/i.test(String(r.rate ?? ""));
              return (
                <tr key={i} className="border-t border-line">
                  <td className="whitespace-nowrap px-3 py-2 text-ink">{r.part ?? ""}</td>
                  <td className="px-3 py-2 capitalize text-ink-2">{r.material ?? ""}</td>
                  <td className="px-3 py-2 text-right text-ink-2">{money(r.part_cost)}</td>
                  <td className={`whitespace-nowrap px-3 py-2 text-right ${notPayable ? "text-amber" : "text-ink-2"}`}>{r.rate ?? ""}</td>
                  <td className="px-3 py-2 text-right text-ink">{money(r.after_depreciation)}</td>
                  <td className="px-3 py-2 text-right text-ink">{money(r.labour)}</td>
                  {staff && (
                    <td className="max-w-[160px] truncate px-3 py-2 font-mono text-[11px] text-ink-3" title={r.clause}>
                      {shortClause(r.clause)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            {ws.subtotal != null && (
              <tr className="border-t border-line-strong">
                <td colSpan={5} className="px-3 py-2 text-ink-2">Subtotal</td>
                <td className="px-3 py-2 text-right text-ink">{money(ws.subtotal)}</td>
                {staff && <td />}
              </tr>
            )}
            {(ws.deductibles || []).map((d, i) => (
              <tr key={i} className="border-t border-line">
                <td colSpan={5} className="px-3 py-2 text-ink-2">Less {d.name ?? "deductible"}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right text-ink-2">−{isNum(d.amount) ? money(d.amount) : (d.amount ?? "—")}</td>
                {staff && <td className="truncate px-3 py-2 font-mono text-[11px] text-ink-3">{shortClause(d.clause)}</td>}
              </tr>
            ))}
            {ws.payable != null && (
              <tr className="border-t border-line-strong bg-surface-2">
                <td colSpan={5} className="px-3 py-2.5 font-semibold text-ink">{staff ? "Payable" : "LaneSure pays"}</td>
                <td className="px-3 py-2.5 text-right text-[14px] font-semibold text-ink">{money(ws.payable)}</td>
                {staff && <td />}
              </tr>
            )}
          </tfoot>
        </table>
      </div>
      {!!ws.notes?.length && (
        <ul className="mt-2 space-y-1 text-[13px] text-ink-2">
          {ws.notes.map((n, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-[9px] size-1 shrink-0 rounded-full bg-ink-3" aria-hidden="true" />
              {n}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
