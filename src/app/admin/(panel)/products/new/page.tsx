import { ProductForm } from "@/components/admin/ProductForm";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireAdmin();
  return (
    <>
      <PageTitle back={{ href: "/admin/products", label: "Products" }}>New product</PageTitle>
      <ProductForm />
    </>
  );
}
