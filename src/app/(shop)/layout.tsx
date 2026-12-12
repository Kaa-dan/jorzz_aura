import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CartDrawer, type Suggestion } from "@/components/CartDrawer";
import { stockFor, toArtInfo } from "@/lib/products";
import { getProducts } from "@/lib/server/catalog";

async function Drawer() {
  const products = await getProducts();
  const suggestions: Suggestion[] = products
    .filter((p) => p.stock > 0)
    .sort((a, b) => Number(!!b.bestseller) - Number(!!a.bestseller) || a.price - b.price)
    .slice(0, 6)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      price: p.price,
      art: toArtInfo(p),
      option: p.option && { name: p.option.name, values: p.option.values.filter((v) => stockFor(p, v) > 0) },
    }));
  return <CartDrawer suggestions={suggestions} />;
}

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-ivory"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <Drawer />
    </>
  );
}
