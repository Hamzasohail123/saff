import { Inbox, MoonStar } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AppShell } from "@/components/saff/app-shell";
import { Avatar, AvatarStack } from "@/components/saff/avatar";
import { CrescentProgress } from "@/components/saff/crescent-progress";
import { DemoBanner } from "@/components/saff/demo-banner";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { LanternStreak } from "@/components/saff/lantern-streak";
import { NiyyahLine } from "@/components/saff/niyyah-line";
import { PageTransition } from "@/components/saff/page-transition";
import { PointsPill } from "@/components/saff/points-pill";
import { RewardChest } from "@/components/saff/reward-chest";
import { SkeletonCard, SkeletonList } from "@/components/saff/skeletons";
import { ThemeToggle } from "@/components/saff/theme-toggle";
import { CelebrationDemo, NextPrayerDemo, SaffRowDemo } from "./gallery-demos";
import { MoodLinks, MoodSwitcher } from "./mood-switcher";

export const metadata: Metadata = { title: "Design" };

const PEOPLE = ["ibrahim-demo", "zayd-demo", "musa-demo", "hamza-demo", "adam-demo", "idris-demo", "omar-demo"].map((seed) => ({
  seed,
  name: seed.split("-")[0],
}));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="px-1 text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPage({ searchParams }: PageProps<"/design">) {
  return (
    <AppShell activeHref="/home" rewardsBadge>
      <PageTransition className="space-y-8">
        <header className="space-y-4 pt-2 text-sky-ink">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span lang="ar" data-logo className="font-arabic text-5xl leading-none font-bold text-sky-accent drop-shadow">
                صف
              </span>
              <div>
                <h1 className="text-2xl font-extrabold">Night to Dawn</h1>
                <p className="text-sm text-sky-ink-muted">Saff design system</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
          <Suspense fallback={<MoodLinks active={null} />}>
            <MoodSwitcher searchParams={searchParams} />
          </Suspense>
        </header>

        <GlassCard tone="sky">
          <NextPrayerDemo />
        </GlassCard>

        <Section title="Streak, points and rewards">
          <GlassCard className="flex items-end justify-around gap-2">
            <LanternStreak streak={0} size={64} />
            <LanternStreak streak={7} size={72} />
            <LanternStreak streak={40} size={88} />
          </GlassCard>
          <div className="flex flex-wrap gap-2">
            <PointsPill points={10} variant="delta" label="Maghrib" />
            <PointsPill points={15} variant="delta" label="Fajr" />
            <PointsPill points={340} />
            <PointsPill points={4} variant="delta" tone="gold" label="Quran" />
            <PointsPill points={1250} tone="gold" size="sm" />
          </div>
          <RewardChest count={3} href="/rewards" />
          <RewardChest count={0} />
        </Section>

        <Section title="Ramadan progress">
          <GlassCard className="flex items-end justify-around">
            <CrescentProgress day={0} size={72} label="New moon" />
            <CrescentProgress day={12} size={96} />
            <CrescentProgress day={30} size={72} label="Eid!" />
          </GlassCard>
        </Section>

        <Section title="The Saff row">
          <GlassCard>
            <SaffRowDemo />
          </GlassCard>
        </Section>

        <Section title="Check-in celebration">
          <GlassCard className="p-3">
            <CelebrationDemo />
          </GlassCard>
        </Section>

        <Section title="Niyyah">
          <GlassCard>
            <NiyyahLine
              arabic="إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ"
              english="Actions are only by intentions."
              source={{ label: "Sahih al-Bukhari 1", href: "https://sunnah.com/bukhari:1" }}
            />
          </GlassCard>
        </Section>

        <Section title="Avatars">
          <GlassCard className="space-y-4">
            <div className="flex items-end gap-3">
              <Avatar seed="yusuf-demo" name="Yusuf" size="xl" ring />
              <Avatar seed="ibrahim-demo" name="Ibrahim" size="lg" />
              <Avatar seed="zayd-demo" name="Zayd" size="md" />
              <Avatar seed="musa-demo" name="Musa" size="sm" />
              <Avatar seed="hamza-demo" name="Hamza" size="xs" />
            </div>
            <AvatarStack people={PEOPLE} max={5} />
          </GlassCard>
        </Section>

        <Section title="Banners and empty states">
          <DemoBanner />
          <EmptyState
            icon={<MoonStar />}
            title="No squad yet"
            body="Got a code from your leader? Pop it in and you're in the row."
            action={
              <span className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
                Enter a code
              </span>
            }
          />
          <EmptyState icon={<Inbox />} title="All caught up" body="Nothing waiting for you. Enjoy the quiet." />
        </Section>

        <Section title="Loading (skeletons, never spinners)">
          <SkeletonCard />
          <SkeletonList rows={3} />
        </Section>
      </PageTransition>
    </AppShell>
  );
}
