import Link from "next/link";
import { moveBanner, toggleBanner } from "@/app/admin/actions";
import { AnnouncementsForm } from "@/components/admin/StorefrontForms";
import { Badge, Card, formatDate, PageTitle } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/server/auth";
import { defaultAnnouncements } from "@/lib/server/content";
import { collections } from "@/lib/server/db";

export const metadata = { title: "Storefront" };

export default async function StorefrontPage() {
  await requireAdmin();
  const { banners, settings } = await collections();
  const [list, s] = await Promise.all([banners.find().sort({ position: 1, createdAt: 1 }).toArray(), settings.findOne({ _id: "site" })]);
  const now = new Date();
  const small = "flex h-9 min-w-9 items-center justify-center border border-line bg-white px-2 text-xs hover:border-ink disabled:opacity-30";

  return (
    <>
      <PageTitle>Storefront</PageTitle>
      <div className="space-y-6">
        <Card
          title="Home page banners"
          description="Slides at the top of the home page, in this order. With no active banners, the built-in hero shows."
          action={<Link href="/admin/storefront/banners/new" className="btn btn-dark">Add banner</Link>}
        >
          {list.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {list.map((b, i) => {
                const id = b._id.toHexString();
                const live = b.active && (!b.startsAt || b.startsAt <= now) && (!b.endsAt || b.endsAt > now);
                return (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap sm:gap-4">
                    <Link href={`/admin/storefront/banners/${id}`} className="relative block aspect-[2/1] w-32 shrink-0 overflow-hidden bg-cream sm:w-40">
                      {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                      <img src={b.image} alt="" className="h-full w-full object-cover" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/admin/storefront/banners/${id}`} className="font-serif text-lg leading-tight hover:underline">{b.title}</Link>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        {live ? <Badge tone="green">Showing</Badge> : !b.active ? <Badge>Off</Badge> : b.startsAt && b.startsAt > now ? <Badge tone="sky">Scheduled</Badge> : <Badge>Ended</Badge>}
                        {b.startsAt && <span>from {formatDate(b.startsAt)}</span>}
                        {b.endsAt && <span>until {formatDate(b.endsAt)}</span>}
                        {b.ctaHref && <span className="truncate">→ {b.ctaHref}</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <form action={moveBanner}>
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="dir" value="up" />
                        <button type="submit" className={small} disabled={i === 0} aria-label={`Move ${b.title} up`}>↑</button>
                      </form>
                      <form action={moveBanner}>
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="dir" value="down" />
                        <button type="submit" className={small} disabled={i === list.length - 1} aria-label={`Move ${b.title} down`}>↓</button>
                      </form>
                      <form action={toggleBanner}>
                        <input type="hidden" name="id" value={id} />
                        <button type="submit" className={small}>{b.active ? "Turn off" : "Turn on"}</button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="border border-dashed border-line p-6 text-center text-sm text-muted">No banners yet. Add one for a sale, a new collection or a festival.</p>
          )}
        </Card>

        <Card title="Announcement bar">
          <AnnouncementsForm initial={s?.announcements ?? []} placeholder={defaultAnnouncements} />
        </Card>
      </div>
    </>
  );
}
