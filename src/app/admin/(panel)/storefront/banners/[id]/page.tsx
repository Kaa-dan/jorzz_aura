import { ObjectId } from "mongodb";
import { notFound } from "next/navigation";
import { deleteBanner } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { BannerForm } from "@/components/admin/StorefrontForms";
import { PageTitle, toLocalInput } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { collections } from "@/lib/server/db";

export const metadata = { title: "Edit banner" };

export default async function EditBannerPage({ params }: PageProps<"/admin/storefront/banners/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const { banners } = await collections();
  const b = await banners.findOne({ _id: new ObjectId(id) });
  if (!b) notFound();
  return (
    <>
      <PageTitle back={{ href: "/admin/storefront", label: "Storefront" }}>{b.title}</PageTitle>
      <BannerForm
        banner={{
          id,
          eyebrow: b.eyebrow,
          title: b.title,
          subtitle: b.subtitle,
          ctaLabel: b.ctaLabel,
          ctaHref: b.ctaHref,
          image: b.image,
          mobileImage: b.mobileImage,
          tone: b.tone,
          active: b.active,
          startsAt: toLocalInput(b.startsAt),
          endsAt: toLocalInput(b.endsAt),
        }}
      />
      <form action={deleteBanner} className="mt-12 max-w-4xl border-t border-line pt-6">
        <input type="hidden" name="id" value={id} />
        <ConfirmButton message={`Delete the banner “${b.title}”?`} className="text-sm text-red-700 underline underline-offset-4">Delete banner</ConfirmButton>
      </form>
    </>
  );
}
