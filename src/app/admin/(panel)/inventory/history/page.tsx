import Link from "next/link";
import type { Filter } from "mongodb";
import { MovesTable, reasonLabel } from "@/components/admin/MovesTable";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { collections, type StockMoveDoc, type StockReason } from "@/lib/server/db";

export const metadata = { title: "Stock history" };

export default async function StockHistoryPage({ searchParams }: PageProps<"/admin/inventory/history">) {
  await requireAdmin();
  const sp = await searchParams;
  const reason = typeof sp.reason === "string" && sp.reason in reasonLabel ? (sp.reason as StockReason) : undefined;
  const query: Filter<StockMoveDoc> = reason ? { reason } : {};
  const { stockMoves } = await collections();
  const moves = await stockMoves.find(query).sort({ createdAt: -1 }).limit(300).toArray();

  return (
    <>
      <PageTitle back={{ href: "/admin/inventory", label: "Inventory" }}>Stock history</PageTitle>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {[["", "All"], ...Object.entries(reasonLabel).map(([k, [l]]) => [k, l])].map(([k, l]) => (
          <Link
            key={k}
            href={k ? `/admin/inventory/history?reason=${k}` : "/admin/inventory/history"}
            className={`shrink-0 border px-3 py-2 text-xs uppercase tracking-[0.12em] ${(reason ?? "") === k ? "border-ink bg-ink text-ivory" : "border-line bg-white"}`}
          >
            {l}
          </Link>
        ))}
      </div>
      <MovesTable moves={moves} showProduct />
      {moves.length === 300 && <p className="mt-3 text-xs text-muted">Showing the latest 300 changes. Export the CSV for everything in stock now.</p>}
    </>
  );
}
