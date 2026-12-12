import { BannerForm } from "@/components/admin/StorefrontForms";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";

export const metadata = { title: "New banner" };

export default async function NewBannerPage() {
  await requireAdmin();
  return (
    <>
      <PageTitle back={{ href: "/admin/storefront", label: "Storefront" }}>New banner</PageTitle>
      <BannerForm />
    </>
  );
}
