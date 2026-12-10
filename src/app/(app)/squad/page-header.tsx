import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Title on the sky with an optional back link, shared by the squad screens. */
export function PageHeader({ title, subtitle, back }: { title: string; subtitle?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="space-y-1 pt-1 text-sky-ink">
      {back && (
        <Link
          href={back.href}
          className="-ml-2 inline-flex min-h-12 items-center gap-1 rounded-full px-2 text-sm font-semibold text-sky-ink-muted outline-none hover:text-sky-ink focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
      )}
      <h1 className="font-heading text-[28px] leading-tight font-extrabold">{title}</h1>
      {subtitle && <p className="text-base text-sky-ink-muted">{subtitle}</p>}
    </header>
  );
}
