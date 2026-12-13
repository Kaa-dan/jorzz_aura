import { ObjectId } from "mongodb";
import { notFound } from "next/navigation";
import { deleteCategory } from "@/app/admin/actions";
import { CategoryForm } from "@/components/admin/CategoryForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { collections } from "@/lib/server/db";

export const metadata = { title: "Edit category" };

export default async function EditCategoryPage({ params }: PageProps<"/admin/categories/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const { categories, products } = await collections();
  const c = await categories.findOne({ _id: new ObjectId(id) });
  if (!c) notFound();
  const count = await products.countDocuments({ category: c.slug });

  return (
    <>
      <PageTitle back={{ href: "/admin/categories", label: "Categories" }}>{c.name}</PageTitle>
      <CategoryForm category={{ id, slug: c.slug, name: c.name, blurb: c.blurb, image: c.image, active: c.active }} />
      <div className="mt-12 max-w-3xl border-t border-line pt-6">
        {count ? (
          <p className="text-sm text-muted">
            {count === 1 ? "1 product is" : `${count} products are`} in this category, so it can&apos;t be deleted. Move or delete {count === 1 ? "it" : "them"} first, or untick “Visible in store” to hide the category.
          </p>
        ) : (
          <form action={deleteCategory}>
            <input type="hidden" name="id" value={id} />
            <ConfirmButton message={`Delete the category “${c.name}”?`} className="text-sm text-red-700 underline underline-offset-4">Delete category</ConfirmButton>
          </form>
        )}
      </div>
    </>
  );
}
