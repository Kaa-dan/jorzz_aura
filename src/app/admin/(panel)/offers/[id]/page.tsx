import { ObjectId } from "mongodb";
import { notFound } from "next/navigation";
import { deleteCoupon } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { CouponForm } from "@/components/admin/CouponForm";
import { PageTitle, toLocalInput } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { collections } from "@/lib/server/db";

export const metadata = { title: "Edit offer" };

export default async function EditOfferPage({ params }: PageProps<"/admin/offers/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!ObjectId.isValid(id)) notFound();
  const { coupons } = await collections();
  const c = await coupons.findOne({ _id: new ObjectId(id) });
  if (!c) notFound();

  return (
    <>
      <PageTitle back={{ href: "/admin/offers", label: "Offers" }}>{c.code}</PageTitle>
      <CouponForm
        coupon={{
          id,
          code: c.code,
          description: c.description,
          type: c.type,
          value: c.value,
          minSubtotal: c.minSubtotal,
          maxDiscount: c.maxDiscount,
          startsAt: toLocalInput(c.startsAt),
          endsAt: toLocalInput(c.endsAt),
          usageLimit: c.usageLimit,
          perCustomer: c.perCustomer,
          active: c.active,
          featured: c.featured,
          used: c.used,
        }}
      />
      <form action={deleteCoupon} className="mt-12 max-w-3xl border-t border-line pt-6">
        <input type="hidden" name="id" value={id} />
        <p className="text-sm text-muted">Past orders keep their discount. To stop a code for now, untick “Active” instead.</p>
        <ConfirmButton message={`Delete ${c.code}?`} className="mt-3 text-sm text-red-700 underline underline-offset-4">Delete offer</ConfirmButton>
      </form>
    </>
  );
}
