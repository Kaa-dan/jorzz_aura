import type { Metadata } from "next";
import { CartPageView } from "@/components/CartPageView";

export const metadata: Metadata = { title: "Your bag" };

export default function CartPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-10 pt-8 sm:px-6 sm:pt-14">
      <h1 className="mb-6 font-serif text-4xl sm:mb-10 sm:text-5xl">Your bag</h1>
      <CartPageView />
    </div>
  );
}
