import { NewOrderForm, type PickProduct } from "@/components/admin/NewOrderForm";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { toAdminProduct } from "@/lib/server/catalog";
import { collections } from "@/lib/server/db";

export const metadata = { title: "New order" };

export default async function NewOrderPage() {
  await requireAdmin();
  const { products } = await collections();
  const list = (await products.find().sort({ name: 1 }).toArray()).map(toAdminProduct);
  const pick: PickProduct[] = list.map((p) => ({
    slug: p.slug,
    name: p.name,
    sku: p.sku,
    price: p.price,
    stock: p.stock,
    option: p.option,
    variants: p.variants,
    image: p.image,
    hidden: !p.active,
  }));
  return (
    <>
      <PageTitle back={{ href: "/admin/orders", label: "Orders" }}>New order</PageTitle>
      <NewOrderForm products={pick} />
    </>
  );
}
