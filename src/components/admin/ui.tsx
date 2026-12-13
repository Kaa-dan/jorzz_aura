import Link from "next/link";
import type { OrderDoc, OrderStatus } from "@/lib/server/db";

const statusStyle: Record<OrderStatus, string> = {
  pending_payment: "bg-line text-muted",
  paid: "bg-green-100 text-green-900",
  confirmed: "bg-amber-100 text-amber-900",
  shipped: "bg-sky-100 text-sky-900",
  delivered: "bg-ink text-ivory",
  cancelled: "bg-red-100 text-red-900",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-[0.7rem] uppercase tracking-[0.08em] ${statusStyle[status]}`}>
      {status.replace("_", " ")}
    </span>
  );
}

export const paymentLabel: Record<OrderDoc["paymentMethod"], string> = {
  razorpay: "Online",
  cod: "Cash on delivery",
  manual: "Google Pay",
  cash: "Cash",
  card: "Card",
};

export const channelLabel = (c: OrderDoc["channel"]) => (c === "store" ? "Store" : c === "phone" ? "Phone" : "Website");

const tones = {
  green: "bg-green-100 text-green-900",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-900",
  sky: "bg-sky-100 text-sky-900",
  grey: "bg-line text-muted",
  ink: "bg-ink text-ivory",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "grey", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-[0.68rem] uppercase tracking-[0.08em] ${tones[tone]}`}>{children}</span>;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function formatDate(d: Date) {
  return dateFmt.format(d);
}

/** Value for <input type="datetime-local">, in India time. */
export function toLocalInput(d?: Date) {
  if (!d) return "";
  return new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16);
}

export function PageTitle({ children, action, back }: { children: React.ReactNode; action?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <>
      {back && (
        <Link href={back.href} className="text-xs uppercase tracking-[0.12em] text-muted hover:text-ink">
          ← {back.label}
        </Link>
      )}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:mb-8">
        <h1 className="min-w-0 break-words font-serif text-3xl sm:text-4xl">{children}</h1>
        {action && <div className="flex flex-wrap gap-2">{action}</div>}
      </div>
    </>
  );
}

/** A titled white panel used to group form fields and reports. */
export function Card({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`border border-line bg-white p-4 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-serif text-2xl">{title}</h2>}
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, href, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; href?: string; tone?: "red" | "amber" | "green" }) {
  const color = tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-800" : tone === "green" ? "text-green-800" : "";
  const body = (
    <>
      <p className="text-[0.68rem] uppercase tracking-[0.1em] text-muted sm:text-xs sm:tracking-[0.12em]">{label}</p>
      <p className={`mt-2 font-serif text-2xl sm:text-3xl ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </>
  );
  return (
    <li className="border border-line bg-white">
      {href ? (
        <Link href={href} className="block h-full p-4 transition-colors hover:bg-cream/50 sm:p-5">{body}</Link>
      ) : (
        <div className="p-4 sm:p-5">{body}</div>
      )}
    </li>
  );
}

export function FormStatus({ state }: { state: { error?: string; message?: string } | undefined }) {
  if (state?.error) return <p role="alert" className="text-sm text-red-700">{state.error}</p>;
  if (state?.message) return <p role="status" className="text-sm text-green-800">{state.message}</p>;
  return null;
}

export const inputCls = "mt-1.5 w-full border border-line bg-white px-3 py-2 text-sm outline-none focus:border-gold-dark disabled:bg-cream/40";
export const labelCls = "block text-xs uppercase tracking-[0.12em] text-muted";
export const hintCls = "mt-1 block text-[0.7rem] normal-case tracking-normal text-muted";
export const tableCls = "w-full border-y border-line bg-white text-sm sm:border";
export const theadCls = "bg-cream text-left text-xs uppercase tracking-[0.1em] text-muted";

export const pct = (n: number) => `${Math.round(n * 10) / 10}%`;
