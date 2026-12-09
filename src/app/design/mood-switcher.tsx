import Link from "next/link";
import { PrayerMoodSync } from "@/components/saff/prayer-mood";
import { PRAYER_MOODS, isPrayerMood, type PrayerMood } from "@/lib/prayer-theme";
import { cn } from "@/lib/utils";

const LABELS: Record<PrayerMood, string> = {
  fajr: "Fajr",
  dhuhr: "Dhuhr",
  asr: "Asr",
  maghrib: "Maghrib",
  isha: "Isha",
};

/** Reads ?mood= (must sit inside <Suspense> under Cache Components) and pins the sky to it. */
export async function MoodSwitcher({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).mood;
  const mood = isPrayerMood(raw) ? raw : null;
  return (
    <>
      <PrayerMoodSync mood={mood} />
      <MoodLinks active={mood} />
    </>
  );
}

export function MoodLinks({ active }: { active: PrayerMood | null }) {
  return (
    <nav aria-label="Prayer mood" className="glass flex gap-1 rounded-full p-1">
      {PRAYER_MOODS.map((m) => (
        <Link
          key={m}
          href={`/design?mood=${m}`}
          scroll={false}
          aria-current={active === m ? "true" : undefined}
          className={cn(
            "flex min-h-11 flex-1 items-center justify-center rounded-full text-xs font-semibold transition-colors",
            active === m ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-foreground/10",
          )}
        >
          {LABELS[m]}
        </Link>
      ))}
    </nav>
  );
}
