import type { Role } from "@prisma/client";

export const ROLE_LABELS: Record<Role, { label: string; blurb: string }> = {
  LEADER: { label: "Leader", blurb: "Run the squad, show the code, award points" },
  MEMBER: { label: "Member", blurb: "Head to the masjid with the squad" },
  PARENT: { label: "Parent", blurb: "Consent, rides and your kids' progress" },
  ANSAR: { label: "Ansar", blurb: "Back the youth with Eidi and meals" },
  PARTNER: { label: "Partner", blurb: "Sponsor iftar, suhoor or Eid breakfast" },
};
