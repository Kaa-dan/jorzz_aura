import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { razorpayEnabled } from "@/lib/server/razorpay";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-10 pt-8 sm:px-6 sm:pt-14">
      <h1 className="mb-6 font-serif text-4xl sm:mb-10 sm:text-5xl">Checkout</h1>
      <CheckoutForm onlineEnabled={razorpayEnabled()} codEnabled={site.codEnabled} manualEnabled={site.manualPaymentEnabled} />
    </div>
  );
}
