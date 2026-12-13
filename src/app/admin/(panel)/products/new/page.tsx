import { ProductForm } from "@/components/admin/ProductForm";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { collections } from "@/lib/server/db";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireAdmin();
  const { categories } = await collections();
  const options = (await categories.find().sort({ position: 1, createdAt: 1 }).toArray()).map((c) => ({ slug: c.slug, name: c.name, active: c.active }));
  return (
    <>
      <PageTitle back={{ href: "/admin/products", label: "Products" }}>New product</PageTitle>
      <ProductForm categories={options} />
    </>
  );
}
