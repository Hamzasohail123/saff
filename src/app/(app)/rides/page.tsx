import type { Prisma, RideStatus } from "@prisma/client";
import { Car, ChevronRight, MapPin, MessageCircleOff, QrCode, ShieldCheck, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Avatar } from "@/components/saff/avatar";
import { EmptyState } from "@/components/saff/empty-state";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { AutoRefresh } from "@/hooks/use-auto-refresh";
import { requireUser } from "@/lib/auth/current-user";
import { loadFeatures, ridesOn } from "@/lib/features";
import { db } from "@/lib/db";
import { formatTime } from "@/lib/format";
import { DONE_STATUSES, isTrustedLink, OPEN_STATUSES, TIMELINE } from "@/lib/rides";
import { addDays, dateKeyIn, ensureSlots, PRAYER_LABELS, slotClosesAt } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { PageHeader } from "../squad/page-header";
import { BlockButton, RequestRide, RideButton, type RequestOption } from "./ride-controls";

export const metadata: Metadata = { title: "Saath Chalo rides" };

const RIDE_INCLUDE = {
  child: { select: { id: true, name: true, avatarSeed: true } },
  requester: { select: { id: true, name: true } },
  driver: { select: { id: true, name: true } },
  slot: { select: { prayer: true, date: true, adhanAt: true, iqamahAt: true } },
  squad: { select: { name: true, timezone: true, country: true, meetPoint: true, masjidName: true } },
} as const;

const first = (name: string) => name.split(" ")[0];

export default async function RidesPage() {
  const f = await loadFeatures();
  if (!ridesOn(f)) notFound();
  const user = await requireUser();
  if (!user.roles.includes("PARENT")) redirect("/home");
  const now = new Date();

  const [children, links] = await Promise.all([
    db.user.findMany({
      where: { guardianId: user.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, avatarSeed: true, memberships: { where: { isLeader: false }, select: { squad: { select: { id: true, timezone: true, country: true } } } } },
    }),
    db.parentLink.findMany({
      where: { OR: [{ parentAId: user.id }, { parentBId: user.id }] },
      include: { parentA: { select: { id: true, name: true, avatarSeed: true } }, parentB: { select: { id: true, name: true, avatarSeed: true } } },
    }),
  ]);
  const connections = links.map((l) => ({ link: l, other: l.parentAId === user.id ? l.parentB : l.parentA }));
  const trustedIds = connections.filter((c) => isTrustedLink(c.link)).map((c) => c.other.id);
  const blockedIds = connections.filter((c) => c.link.blockedById).map((c) => c.other.id);

  // The squads this parent belongs to through their children (or themself)
  const mySquadIds = (
    await db.squadMember.findMany({ where: { OR: [{ userId: user.id }, { user: { guardianId: user.id } }] }, select: { squadId: true } })
  ).map((m) => m.squadId);

  const [mine, driving, available, log] = await Promise.all([
    db.ride.findMany({ where: { requesterId: user.id, status: { in: OPEN_STATUSES } }, include: RIDE_INCLUDE, orderBy: { slot: { adhanAt: "asc" } } }),
    db.ride.findMany({ where: { driverId: user.id, status: { in: OPEN_STATUSES } }, include: RIDE_INCLUDE, orderBy: { slot: { adhanAt: "asc" } } }),
    db.ride.findMany({
      where: { status: "REQUESTED", requesterId: { in: trustedIds }, squadId: { in: mySquadIds }, slot: { iqamahAt: { gte: now } } },
      include: RIDE_INCLUDE,
      orderBy: { slot: { adhanAt: "asc" } },
    }),
    db.ride.findMany({
      where: { status: { in: DONE_STATUSES }, OR: [{ requesterId: user.id }, { driverId: user.id }] },
      include: RIDE_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  // Request form: each child in a squad, with that squad's prayers still to come today and tomorrow
  const options: RequestOption[] = [];
  for (const c of children) {
    const squad = c.memberships[0]?.squad;
    if (!squad) continue;
    const today = dateKeyIn(squad.timezone, now);
    const slots = [];
    for (const [date, day] of [
      [today, "Today"],
      [addDays(today, 1), "Tomorrow"],
    ] as const) {
      const list = await ensureSlots(squad.id, date).catch(() => db.prayerSlot.findMany({ where: { squadId: squad.id, date }, orderBy: { adhanAt: "asc" } }));
      for (const s of list) {
        if (slotClosesAt(s) <= now) continue;
        slots.push({ id: s.id, prayer: PRAYER_LABELS[s.prayer], when: `${day} · ${formatTime(s.adhanAt, squad.timezone, squad.country)}` });
      }
    }
    options.push({ childId: c.id, childName: first(c.name), avatarSeed: c.avatarSeed, slots: slots.slice(0, 6) });
  }

  return (
    <PageTransition className="space-y-5">
      <AutoRefresh intervalMs={10_000} />
      <PageHeader title="Saath Chalo" subtitle="Rides to the masjid with parents you've met in person" back={{ href: "/home", label: "Home" }} />
      <p className="glass flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm text-muted-foreground">
        <MessageCircleOff className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden />
        No chat, no live tracking. You approve every ride, and you sort the pick-up spot in person.
      </p>

      {mine.length > 0 && (
        <Section title="Your children's rides">
          {mine.map((r) => (
            <RideCard key={r.id} ride={r} viewer="requester">
              {r.status === "OFFERED" && (
                <>
                  <RideButton rideId={r.id} action="approve" label={`Approve ${first(r.driver!.name)}`} />
                  <RideButton rideId={r.id} action="decline" label="Decline" tone="quiet" />
                </>
              )}
              {(r.status === "REQUESTED" || r.status === "APPROVED") && <RideButton rideId={r.id} action="cancel" label="Cancel" tone="quiet" />}
            </RideCard>
          ))}
        </Section>
      )}

      {driving.length > 0 && (
        <Section title="You're driving">
          {driving.map((r) => (
            <RideCard key={r.id} ride={r} viewer="driver">
              {r.status === "APPROVED" && <RideButton rideId={r.id} action="pickUp" label={`Picked up ${first(r.child.name)}`} />}
              {(r.status === "AT_MASJID" || r.status === "PICKED_UP") && <RideButton rideId={r.id} action="dropHome" label="Dropped home" />}
              {r.status === "PICKED_UP" && <p className="w-full text-xs text-muted-foreground">At masjid ticks itself when {first(r.child.name)} checks in.</p>}
              {(r.status === "OFFERED" || r.status === "APPROVED") && <RideButton rideId={r.id} action="cancel" label="Can't make it" tone="quiet" />}
            </RideCard>
          ))}
        </Section>
      )}

      {available.length > 0 && (
        <Section title="Rides you can give">
          {available.map((r) => (
            <RideCard key={r.id} ride={r} viewer="driver">
              <RideButton rideId={r.id} action="offer" label="I can take them" />
            </RideCard>
          ))}
        </Section>
      )}

      {options.length > 0 ? (
        <Section title="Ask for a ride">
          <GlassCard className="p-4">
            {trustedIds.length === 0 ? (
              <p className="text-sm text-muted-foreground">Connect with another parent first. Only parents you&apos;ve met can offer.</p>
            ) : (
              <RequestRide options={options} />
            )}
          </GlassCard>
        </Section>
      ) : (
        <EmptyState icon={<Car />} title="Add your child to a squad" body="Rides are for squad prayers. Add your child and join with the leader's code." />
      )}

      <Section title="Parents you trust">
        <Link
          href="/rides/connect"
          className="glass flex min-h-16 items-center gap-3 rounded-3xl px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.99]"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald/12 text-emerald" aria-hidden>
            <QrCode className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-base font-bold">Connect with a parent</span>
            <span className="block text-sm text-muted-foreground">Meet at the masjid and scan each other&apos;s code</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
        {connections.length === 0 ? null : (
          <ul className="glass divide-y divide-border overflow-hidden rounded-3xl" data-testid="connections">
            {connections.map(({ link, other }) => (
              <li key={link.id} className="flex min-h-15 items-center gap-3 px-4 py-2.5">
                <Avatar seed={other.avatarSeed} name="" size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{other.name}</span>
                  <span className={cn("flex items-center gap-1 text-xs", link.verifiedAt ? "text-emerald" : "text-muted-foreground")}>
                    {link.verifiedAt ? (
                      <>
                        <ShieldCheck className="size-3.5" aria-hidden /> Met in person
                      </>
                    ) : (
                      "Waiting for their scan"
                    )}
                  </span>
                </span>
                <BlockButton otherId={other.id} name={other.name} blocked={blockedIds.includes(other.id)} canUnblock={link.blockedById === user.id} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {log.length > 0 && (
        <Section title="Ride log">
          <ul className="glass divide-y divide-border overflow-hidden rounded-3xl" data-testid="ride-log">
            {log.map((r) => (
              <li key={r.id} className="flex min-h-14 items-center gap-3 px-4 py-2.5 text-sm">
                <Avatar seed={r.child.avatarSeed} name="" size="xs" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {first(r.child.name)} · {PRAYER_LABELS[r.slot.prayer]} {r.slot.date.slice(5).split("-").reverse().join("/")}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{r.driver ? `with ${r.driver.name}` : "No driver"}</span>
                </span>
                <span className="shrink-0 text-xs font-bold text-muted-foreground">{STATUS_WORD[r.status]}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </PageTransition>
  );
}

const STATUS_WORD: Record<RideStatus, string> = {
  REQUESTED: "Asked",
  OFFERED: "Offered",
  APPROVED: "Approved",
  PICKED_UP: "Picked up",
  AT_MASJID: "At masjid",
  DROPPED_HOME: "Home ✓",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3" aria-label={title}>
      {/* Glass pill: the first heading lands on the horizon band of the sky */}
      <h2 className="glass flex w-fit items-center gap-2 rounded-full px-3.5 py-1 font-heading text-lg font-bold">
        {title === "Parents you trust" && <UsersRound className="size-4 text-emerald" aria-hidden />}
        {title}
      </h2>
      {children}
    </section>
  );
}

type RideRow = Prisma.RideGetPayload<{ include: typeof RIDE_INCLUDE }>;

function RideCard({ ride, viewer, children }: { ride: RideRow; viewer: "requester" | "driver"; children?: ReactNode }) {
  const { squad, slot } = ride;
  const t = (d: Date) => formatTime(d, squad.timezone, squad.country);
  const today = dateKeyIn(squad.timezone);
  const day = slot.date === today ? "Today" : slot.date === addDays(today, 1) ? "Tomorrow" : slot.date;
  const times = (ride.timeline ?? {}) as Partial<Record<RideStatus, string>>;
  const reached = TIMELINE.findIndex((s) => s.status === ride.status);
  return (
    <article className="glass space-y-4 rounded-3xl p-4" data-testid="ride-card" data-status={ride.status}>
      <div className="flex items-start gap-3">
        <Avatar seed={ride.child.avatarSeed} name="" size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-heading text-base leading-snug font-bold">
            {first(ride.child.name)} to {PRAYER_LABELS[slot.prayer]}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {day} · adhan {t(slot.adhanAt)} · iqamah {t(slot.iqamahAt)}
          </p>
          <p className="text-sm text-muted-foreground">
            {viewer === "requester"
              ? ride.driver
                ? `Driver: ${ride.driver.name}`
                : "Waiting for an offer"
              : `For ${ride.requester.name}`}
          </p>
        </div>
      </div>
      <ol className="grid grid-cols-6 gap-1" aria-label="Ride status">
        {TIMELINE.map((step, i) => {
          const done = i <= reached;
          const at = times[step.status];
          return (
            <li key={step.status} className="flex flex-col items-center gap-1 text-center" aria-current={i === reached ? "step" : undefined}>
              <span className="relative flex w-full items-center justify-center">
                {i > 0 && <span className={cn("absolute right-1/2 h-0.5 w-full", i <= reached ? "bg-emerald" : "bg-foreground/15")} aria-hidden />}
                <span
                  className={cn(
                    "relative grid size-4 place-items-center rounded-full",
                    done ? "bg-emerald" : "bg-foreground/20",
                    i === reached && "shadow-[0_0_0_4px_rgb(16_185_129/0.25)]",
                  )}
                  aria-hidden
                />
              </span>
              <span className={cn("text-[10px] leading-tight font-semibold", done ? "text-foreground" : "text-muted-foreground")}>{step.label}</span>
              <span className="text-[10px] text-muted-foreground tabular-nums">{done && at ? t(new Date(at)) : " "}</span>
            </li>
          );
        })}
      </ol>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <MapPin className="size-3.5 shrink-0 text-emerald" aria-hidden />
        {squad.masjidName} · coordinate the pick-up in person
      </p>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}
