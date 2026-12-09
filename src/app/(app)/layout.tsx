import { Suspense } from "react";
import { AppShell } from "@/components/saff/app-shell";
import { DemoBanner } from "@/components/saff/demo-banner";
import { PrayerMoodSync } from "@/components/saff/prayer-mood";
import { SkeletonCard, SkeletonList } from "@/components/saff/skeletons";
import { getCurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { getPrayerDay } from "@/lib/aladhan";
import { DAILY_PRAYERS, dateKeyIn, wallTimeToUtc } from "@/lib/schedule";
import { getMySquad } from "@/lib/squads";

async function DemoGate() {
  const user = await getCurrentUser();
  return user?.isDemo ? <DemoBanner className="mb-4" /> : null;
}

/** The sky follows the user's squad prayer times; without a squad it falls back to the clock. */
async function MoodGate() {
  const user = await getCurrentUser();
  const squad = user ? await getMySquad(user) : null;
  if (!squad) return <PrayerMoodSync />;
  // All five adhan times (not just the scheduled ones), so noon is Dhuhr even if Dhuhr doesn't count
  const today = dateKeyIn(squad.timezone);
  const day = await getPrayerDay(squad, today);
  const slots = day
    ? DAILY_PRAYERS.map((p) => ({ prayer: p, adhanAt: wallTimeToUtc(today, day.timings[p], squad.timezone).toISOString() }))
    : (await db.prayerSlot.findMany({ where: { squadId: squad.id, date: today }, select: { prayer: true, adhanAt: true } })).map((s) => ({
        prayer: s.prayer,
        adhanAt: s.adhanAt.toISOString(),
      }));
  return <PrayerMoodSync slots={slots.length ? slots : null} />;
}

/** Tabbed screens: sky, demo banner for demo accounts, bottom tab bar. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <DemoGate />
        <MoodGate />
      </Suspense>
      <Suspense
        fallback={
          <div className="space-y-4 pt-2">
            <SkeletonCard lines={2} />
            <SkeletonList rows={3} />
          </div>
        }
      >
        {children}
      </Suspense>
    </AppShell>
  );
}
