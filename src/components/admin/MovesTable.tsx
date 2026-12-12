import Link from "next/link";
import type { StockMoveDoc, StockReason } from "@/lib/server/db";
import { formatCost } from "@/lib/site";
import { Badge, formatDate, tableCls, theadCls, type Tone } from "./ui";

export const reasonLabel: Record<StockReason, [string, Tone]> = {
  initial: ["Opening stock", "grey"],
  purchase: ["Received", "green"],
  adjustment: ["Correction", "sky"],
  damaged: ["Damaged", "red"],
  lost: ["Lost", "red"],
  return: ["Returned", "green"],
  sale: ["Sold", "ink"],
  cancel: ["Order cancelled", "amber"],
};

export function MovesTable({ moves, showProduct = false }: { moves: StockMoveDoc[]; showProduct?: boolean }) {
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className={tableCls}>
        <thead className={theadCls}>
          <tr>
            <th className="p-3">When</th>
            {showProduct && <th className="p-3">Product</th>}
            <th className="p-3">What</th>
            <th className="p-3 text-right">Change</th>
            <th className="hidden p-3 text-right sm:table-cell">After</th>
            <th className="hidden p-3 md:table-cell">Details</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {moves.map((m) => {
            const [label, tone] = reasonLabel[m.reason];
            return (
              <tr key={m._id.toHexString()}>
                <td className="whitespace-nowrap p-3 align-top text-muted">{formatDate(m.createdAt)}</td>
                {showProduct && (
                  <td className="p-3 align-top">
                    <Link href={`/admin/inventory/${m.productId.toHexString()}`} className="hover:underline">{m.name}</Link>
                    {m.variant && <span className="text-muted"> · {m.variant}</span>}
                  </td>
                )}
                <td className="p-3 align-top">
                  <Badge tone={tone}>{label}</Badge>
                  {!showProduct && m.variant && <span className="ml-2 text-muted">{m.variant}</span>}
                  <span className="mt-1 block text-xs text-muted md:hidden">{details(m)}</span>
                </td>
                <td className={`whitespace-nowrap p-3 text-right align-top font-medium ${m.delta > 0 ? "text-green-800" : "text-red-700"}`}>
                  {m.delta > 0 ? `+${m.delta}` : m.delta}
                </td>
                <td className="hidden p-3 text-right align-top text-muted sm:table-cell">{m.after ?? "—"}</td>
                <td className="hidden p-3 align-top text-muted md:table-cell">{details(m)}</td>
              </tr>
            );
          })}
          {moves.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted">No stock changes recorded yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function details(m: StockMoveDoc) {
  return [m.orderNumber && `Order ${m.orderNumber}`, m.unitCost != null && `${formatCost(m.unitCost)} each`, m.note, m.by]
    .filter(Boolean)
    .join(" · ");
}
