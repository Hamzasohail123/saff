import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/saff/avatar";
import { GlassCard } from "@/components/saff/glass-card";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { loadFeatures } from "@/lib/features";
import { db } from "@/lib/db";
import { confirmConsent } from "@/server/actions/membership";
import { PageHeader } from "../../squad/page-header";
import { AddChildForm, JoinChildForm } from "./child-forms";

export const metadata: Metadata = { title: "Your children" };

const AGE = { UNDER_13: "Under 13", TEEN_13_17: "13–17", ADULT_18_PLUS: "18+" } as const;

export default async function ChildrenPage() {
  const f = await loadFeatures();
  if (!f.parentRole) notFound();
  const parent = await requireUser("PARENT");
  const children = await db.user.findMany({
    where: { guardianId: parent.id },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      ageBand: true,
      avatarSeed: true,
      memberships: { select: { id: true, consentStatus: true, squad: { select: { name: true } } } },
    },
  });

  return (
    <PageTransition className="space-y-5">
      <PageHeader
        title="Your children"
        subtitle="Make their login, add them to a squad and confirm consent. They never get DMs from anyone."
        back={{ href: "/home", label: "Home" }}
      />

      {children.length > 0 && (
        <ul className="space-y-3">
          {children.map((c) => (
            <li key={c.id}>
              <GlassCard className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <Avatar seed={c.avatarSeed} name={c.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-base font-bold">{c.name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {AGE[c.ageBand]} · logs in with {c.username ?? c.email}
                    </p>
                  </div>
                </div>
                {c.memberships.length > 0 && (
                  <ul className="space-y-2">
                    {c.memberships.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-2 rounded-2xl bg-background/50 px-3 py-2 text-sm">
                        <span className="min-w-0 truncate font-semibold">{m.squad.name}</span>
                        {m.consentStatus === "SELF_ATTESTED" ? (
                          <form action={confirmConsent.bind(null, m.id)}>
                            <button
                              type="submit"
                              className="min-h-11 shrink-0 rounded-full bg-emerald px-3 text-xs font-bold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"
                            >
                              Confirm consent
                            </button>
                          </form>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald">
                            <ShieldCheck className="size-3.5" aria-hidden />
                            {m.consentStatus === "GUARDIAN_CONFIRMED" ? "You confirmed" : "18+"}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <JoinChildForm childId={c.id} name={c.name} />
              </GlassCard>
            </li>
          ))}
        </ul>
      )}

      <AddChildForm />
    </PageTransition>
  );
}
