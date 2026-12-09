import Link from "next/link";
import { AppShell } from "@/components/saff/app-shell";

// Placeholder until the onboarding cards land (plan.md checkpoint 6).
export default function WelcomePage() {
  return (
    <AppShell tabBar={false}>
      <main className="flex min-h-[80svh] flex-col items-center justify-center gap-4 text-center text-sky-ink">
        <span lang="ar" className="font-arabic text-7xl font-bold text-sky-accent">
          صف
        </span>
        <h1 className="text-3xl font-extrabold">Saff</h1>
        <p className="max-w-xs text-sky-ink-muted">Your squad for jama&apos;ah. Go to the masjid together.</p>
        <Link
          href="/design"
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground"
        >
          See the design system
        </Link>
      </main>
    </AppShell>
  );
}
