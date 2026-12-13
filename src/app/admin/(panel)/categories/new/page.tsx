import { CategoryForm } from "@/components/admin/CategoryForm";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";

export const metadata = { title: "New category" };

export default async function NewCategoryPage() {
  await requireAdmin();
  return (
    <>
      <PageTitle back={{ href: "/admin/categories", label: "Categories" }}>New category</PageTitle>
      <CategoryForm />
    </>
  );
}
