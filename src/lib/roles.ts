import type { Role } from "@prisma/client";

/** Plain-English labels. `sub` is the small Arabic/secondary label shown next to it. */
export const ROLE_LABELS: Record<Role, { label: string; sub?: string; blurb: string }> = {
  LEADER: { label: "Leader", blurb: "Run the squad and show the code" },
  MEMBER: { label: "Youth", blurb: "Walk to the masjid with your squad" },
  PARENT: { label: "Parent", blurb: "Consent, rides and your kids' progress" },
  ANSAR: { label: "Supporter", sub: "Ansar", blurb: "Give Eidi, iftar or suhoor" },
  PARTNER: { label: "Partner", blurb: "Sponsor iftar, suhoor or Eid breakfast" },
};

/** The role switches that change which roles are shown (passed in, so this file stays client-safe). */
export interface RoleFlags {
  parentRole: boolean;
  partnerRole: boolean;
}

/** With their switch off, Parent and Partner accounts are shown (and give) as Supporters. */
export function visibleRole(role: Role, f: RoleFlags): Role {
  if (role === "PARENT" && !f.parentRole) return "ANSAR";
  if (role === "PARTNER" && !f.partnerRole) return "ANSAR";
  return role;
}

const ROLE_ORDER: Role[] = ["LEADER", "MEMBER", "ANSAR", "PARENT", "PARTNER"];

/** The roles a user can pick between, after mapping hidden roles, without duplicates. */
export function visibleRoles(roles: readonly Role[], f: RoleFlags): Role[] {
  const shown = new Set(roles.map((r) => visibleRole(r, f)));
  return ROLE_ORDER.filter((r) => shown.has(r));
}

/** Whether a role may be the active role right now. */
export function roleEnabled(role: Role, f: RoleFlags) {
  return visibleRole(role, f) === role;
}
