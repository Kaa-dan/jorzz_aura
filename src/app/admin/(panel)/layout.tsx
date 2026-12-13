import Image from "next/image";
import { Suspense } from "react";
import { logout } from "@/app/admin/actions";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/server/auth";

async function Gate({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* Phones: a top bar with a scrollable nav row. md+: a sticky sidebar. */}
      <aside className="sticky top-0 z-20 flex shrink-0 flex-col bg-ink text-ivory md:h-dvh md:w-56 lg:w-60">
        <div className="flex items-center justify-between gap-4 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6 md:py-6">
          <p className="flex items-center gap-3 font-serif text-lg tracking-[0.2em] uppercase md:text-xl">
            <Image src="/brand/jr-monogram.png" alt="" width={40} height={40} className="h-8 w-8 rounded-full ring-1 ring-gold/40 md:h-10 md:w-10" />
            <span>Jorzz <span className="text-gold">Aura</span></span>
          </p>
          <form action={logout} className="md:hidden">
            <button type="submit" className="px-1 py-2 text-xs text-ivory/70 underline underline-offset-4 hover:text-ivory">Sign out</button>
          </form>
        </div>
        <AdminNav storeUrl={process.env.SITE_URL} />
        <form action={logout} className="mt-auto hidden border-t border-ivory/10 p-6 text-xs text-ivory/60 md:block">
          <p className="truncate">{admin.email}</p>
          <button type="submit" className="mt-2 underline underline-offset-4 hover:text-ivory">Sign out</button>
        </form>
      </aside>
      <div className="min-w-0 flex-1 bg-ivory px-4 pb-10 pt-6 sm:px-6 md:p-8 lg:p-10">{children}</div>
    </div>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="p-10 text-muted">Loading…</p>}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
