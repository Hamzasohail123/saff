import type { Metadata } from "next";
import { EmptyState } from "@/components/saff/empty-state";
import { PageTransition } from "@/components/saff/page-transition";
import { requireUser } from "@/lib/auth/current-user";
import { createSquad } from "@/server/actions/squad";
import { PageHeader } from "../page-header";
import { NEW_SQUAD_DEFAULTS, SquadForm } from "../squad-form";

export const metadata: Metadata = { title: "Start a squad" };

export default async function NewSquadPage() {
  const user = await requireUser("LEADER");
  return (
    <PageTransition className="space-y-5">
      <PageHeader title="Start a squad" subtitle="Two minutes, then share the invite on WhatsApp." back={{ href: "/home", label: "Home" }} />
      {user.ageBand === "ADULT_18_PLUS" ? (
        <SquadForm mode="create" action={createSquad} initial={NEW_SQUAD_DEFAULTS} />
      ) : (
        <EmptyState title="Leaders are 18+" body="Ask an imam or a youth worker to start the squad, then join with their code." />
      )}
    </PageTransition>
  );
}
