import { ObjectId } from "mongodb";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteProduct } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { ProductForm } from "@/components/admin/ProductForm";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { toAdminProduct } from "@/lib/server/catalog";
import { collections } from "@/lib/server/db";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const { products, categories } = await collections();
  const options = (await categories.find().sort({ position: 1, createdAt: 1 }).toArray()).map((c) => ({ slug: c.slug, name: c.name, active: c.active }));
  const doc = await products.findOne({ _id: new ObjectId(id) });
  if (!doc) notFound();
  const product = toAdminProduct(doc);

  return (
    <>
      <PageTitle
        back={{ href: "/admin/products", label: "Products" }}
        action={
          <>
            <Link href={`/admin/inventory/${id}`} className="btn btn-outline">Stock &amp; history</Link>
            {process.env.SITE_URL && product.active && (
              <a href={`${process.env.SITE_URL}/products/${product.slug}`} className="btn btn-outline" target="_blank" rel="noopener">View ↗</a>
            )}
          </>
        }
      >
        {product.name}
      </PageTitle>
      <ProductForm product={product} categories={options} />
      <form action={deleteProduct} className="mt-12 max-w-4xl border-t border-line pt-6">
        <input type="hidden" name="id" value={id} />
        <p className="text-sm text-muted">Deleting removes the product from the shop and the admin. Past orders keep their details. To take it off sale for now, untick “Visible in store” instead.</p>
        <ConfirmButton message={`Delete ${product.name}? This can't be undone.`} className="mt-3 text-sm text-red-700 underline underline-offset-4">
          Delete product
        </ConfirmButton>
      </form>
    </>
  );
}
