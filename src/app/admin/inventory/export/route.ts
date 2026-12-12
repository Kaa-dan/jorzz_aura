import { getAdmin } from "@/lib/server/auth";
import { toAdminProduct } from "@/lib/server/catalog";
import { collections } from "@/lib/server/db";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Quote every cell, and stop spreadsheets treating text as a formula.
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Current stock, one row per product (or per size/length), for spreadsheets. */
export async function GET() {
  if (!(await getAdmin())) return new Response("Sign in again.", { status: 401 });
  const { products } = await collections();
  const list = (await products.find().sort({ name: 1 }).toArray()).map(toAdminProduct);

  const header = ["SKU", "Product", "Category", "Option", "Stock", "Cost price", "Selling price", "MRP", "Margin %", "Value at cost", "Value at retail", "Supplier", "Weight (g)", "Visible"];
  const rows = list.flatMap((p) => {
    const parts = p.variants?.length ? p.variants.map((v) => ({ option: `${p.option?.name} ${v.value}`, stock: v.stock })) : [{ option: "", stock: p.stock }];
    return parts.map(({ option, stock }) => [
      p.sku, p.name, p.category, option, stock,
      p.costPrice, p.price, p.compareAtPrice,
      p.costPrice != null ? (((p.price - p.costPrice) / p.price) * 100).toFixed(1) : "",
      p.costPrice != null ? (Math.max(0, stock) * p.costPrice).toFixed(2) : "",
      Math.max(0, stock) * p.price,
      p.supplier, p.weightGrams, p.active ? "yes" : "no",
    ]);
  });
  const body = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const date = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jorzz-aura-inventory-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
