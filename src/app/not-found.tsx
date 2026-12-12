import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center sm:py-32">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 font-serif text-4xl sm:text-5xl">This piece has wandered off</h1>
      <p className="mt-4 text-muted">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      <Link href="/shop" className="btn btn-dark mt-8">Back to the shop</Link>
    </div>
  );
}
