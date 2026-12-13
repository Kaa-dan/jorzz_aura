import Link from "next/link";
import { moveCategory, toggleCategory } from "@/app/admin/actions";
import { ProductArt } from "@/components/ProductArt";
import { Badge, Card, PageTitle } from "@/components/admin/ui";
import { toArtInfo } from "@/lib/products";
import { requireAdmin } from "@/lib/server/auth";
import { toProduct } from "@/lib/server/catalog";
import { collections } from "@/lib/server/db";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requireAdmin();
  const { categories, products } = await collections();
  const [list, docs] = await Promise.all([
    categories.find().sort({ position: 1, createdAt: 1 }).toArray(),
    products.find().sort({ createdAt: 1, _id: 1 }).toArray(),
  ]);
  const all = docs.map(toProduct);
  const small = "flex h-9 min-w-9 items-center justify-center border border-line bg-white px-2 text-xs hover:border-ink disabled:opacity-30";

  return (
    <>
      <PageTitle action={<Link href="/admin/categories/new" className="btn btn-dark">Add category</Link>}>Categories</PageTitle>
      <Card title="On the shop, in this order" description="Used in the menu, footer, filters and home page. The home page layout adjusts to how many are showing.">
        {list.length ? (
          <ul className="divide-y divide-line border-y border-line">
            {list.map((c, i) => {
              const id = c._id.toHexString();
              const own = all.filter((p) => p.category === c.slug);
              const visible = own.filter((p) => p.active);
              const cover = visible.find((p) => p.bestseller) ?? visible[0];
              return (
                <li key={id} className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap sm:gap-4">
                  <Link href={`/admin/categories/${id}`} tabIndex={-1} aria-hidden className="relative block h-20 w-16 shrink-0 overflow-hidden bg-cream">
                    {c.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
                      <img src={c.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      cover && <ProductArt product={{ ...toArtInfo(cover), images: cover.images }} sizes="64px" />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/categories/${id}`} className="font-serif text-lg leading-tight hover:underline">{c.name}</Link>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      {!c.active ? <Badge>Hidden</Badge> : visible.length ? <Badge tone="green">Showing</Badge> : <Badge tone="amber">Waiting for products</Badge>}
                      <span>{own.length} {own.length === 1 ? "product" : "products"}</span>
                      <span className="truncate">/collections/{c.slug}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {(["up", "down"] as const).map((dir) => (
                      <form key={dir} action={moveCategory}>
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="dir" value={dir} />
                        <button type="submit" className={small} disabled={dir === "up" ? i === 0 : i === list.length - 1} aria-label={`Move ${c.name} ${dir}`}>{dir === "up" ? "↑" : "↓"}</button>
                      </form>
                    ))}
                    <form action={toggleCategory}>
                      <input type="hidden" name="id" value={id} />
                      <button type="submit" className={small}>{c.active ? "Hide" : "Show"}</button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="border border-dashed border-line p-6 text-center text-sm text-muted">No categories yet. Add one, then assign products to it.</p>
        )}
      </Card>
    </>
  );
}
