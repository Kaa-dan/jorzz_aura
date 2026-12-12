import { CouponForm } from "@/components/admin/CouponForm";
import { PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";

export const metadata = { title: "New offer" };

export default async function NewOfferPage() {
  await requireAdmin();
  return (
    <>
      <PageTitle back={{ href: "/admin/offers", label: "Offers" }}>New offer</PageTitle>
      <CouponForm />
    </>
  );
}
