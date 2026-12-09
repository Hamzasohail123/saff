import { Plus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/saff/empty-state";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { readOffsets } from "@/lib/schedule";
import { CITY_PRESETS } from "@/lib/squad-options";
import { getLedSquad } from "@/lib/squads";
import { updateSquad } from "@/server/actions/squad";
import { PageHeader } from "../page-header";
import { SquadForm, type SquadFormValues } from "../squad-form";

export const metadata: Metadata = { title: "Squad settings" };

type Daily = SquadFormValues["weekday"][number];
const daily = (list: string[]) => list.filter((p): p is Daily => p !== "TARAWEEH");

export default async function SquadSettingsPage() {
  const user = await requireUser("LEADER");
  const squad = await getLedSquad(user.id);
  if (!squad) {
    return (
      <PageTransition className="space-y-5">
        <PageHeader title="Squad settings" back={{ href: "/home", label: "Home" }} />
        <EmptyState
          icon={<UsersRound />}
          title="You don't lead a squad yet"
          action={
            <Link href="/squad/new" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald px-5 font-semibold text-primary-foreground">
              <Plus className="size-4" aria-hidden />
              Start a squad
            </Link>
          }
        />
      </PageTransition>
    );
  }

  const preset = CITY_PRESETS.find((p) => p.latitude === squad.latitude && p.longitude === squad.longitude);
  const challenge = [...squad.challenges].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const initial: SquadFormValues = {
    name: squad.name,
    masjidName: squad.masjidName,
    preset: preset?.key ?? "custom",
    city: squad.city,
    country: squad.country,
    latitude: String(squad.latitude),
    longitude: String(squad.longitude),
    meetPoint: squad.meetPoint,
    method: squad.method,
    asrSchool: squad.asrSchool,
    offsets: readOffsets(squad.iqamahOffsets),
    weekday: daily(squad.weekdayPrayers),
    weekend: daily(squad.weekendPrayers),
    challenge: Boolean(challenge),
    challengeTitle: challenge?.title ?? "Ramadan 1448 Jama'ah Challenge",
    challengeStart: challenge?.startDate ?? "2027-02-08",
    challengeEid: challenge?.eidDate ?? "",
    challengeTaraweeh: challenge?.taraweeh ?? true,
  };

  return (
    <PageTransition className="space-y-5">
      <PageHeader title="Squad settings" subtitle={squad.name} back={{ href: "/home", label: "Home" }} />
      <SquadForm mode="edit" action={updateSquad.bind(null, squad.id)} initial={initial} />
    </PageTransition>
  );
}
