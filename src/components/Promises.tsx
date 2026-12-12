import { promises } from "@/lib/site";
import { Icon } from "./Icon";

export function Promises({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <ul className="grid grid-cols-2 gap-3 text-xs">
        {[...promises.slice(0, 3), { title: "Free shipping", icon: "truck" as const }].map((p) => (
          <li key={p.title} className="flex items-center gap-2 border border-line px-3 py-2.5">
            <Icon name={p.icon} className="h-4 w-4 shrink-0 text-gold-dark" />
            {p.title}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="grid gap-px overflow-hidden border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
      {promises.map((p) => (
        <li key={p.title} className="bg-ivory p-6 text-center sm:p-8">
          <Icon name={p.icon} className="mx-auto h-8 w-8 text-gold-dark" />
          <h3 className="mt-4 font-serif text-2xl">{p.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{p.text}</p>
        </li>
      ))}
    </ul>
  );
}
