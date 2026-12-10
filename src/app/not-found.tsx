import { House, SearchX } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/saff/app-shell";
import { EmptyState } from "@/components/saff/empty-state";

/** The "Page not found" card, shared by the root 404 and the (app) one. */
export function NotFoundCard() {
  return (
    <div className="pt-16">
      <EmptyState
        icon={<SearchX />}
        title="Page not found"
        body="This page isn't here. Head back home and carry on with your squad."
        action={
          <Link
            href="/home"
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep px-6 text-base font-bold text-midnight outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
          >
            <House className="size-5" aria-hidden />
            Go home
          </Link>
        }
      />
    </div>
  );
}

/** Unknown URLs outside the app shell. */
export default function NotFound() {
  return (
    <AppShell tabBar={false}>
      <NotFoundCard />
    </AppShell>
  );
}
