// Judge-facing demo accounts (created by prisma/seed.ts).

export type DemoRole = "LEADER" | "MEMBER" | "PARENT" | "ANSAR" | "PARTNER";

export const DEMO_ACCOUNTS: Record<DemoRole, { email: string; label: string; who: string }> = {
  LEADER: { email: "leader@demo.saff.app", label: "Leader", who: "Ustadh Bilal · runs the squad" },
  MEMBER: { email: "member@demo.saff.app", label: "Youth", who: "Yusuf, 16 · in the row" },
  PARENT: { email: "parent@demo.saff.app", label: "Parent", who: "Tariq · rides and consent" },
  ANSAR: { email: "ansar@demo.saff.app", label: "Supporter", who: "Uncle Rashid · gives Eidi and iftar" },
  PARTNER: { email: "partner@demo.saff.app", label: "Partner", who: "Al-Noor Grill · sponsors suhoor" },
};

/** The demo buttons shown: Leader, Youth, Supporter, plus Parent and Partner when their switches are on. */
export function demoRoles(f: { parentRole: boolean; partnerRole: boolean }): DemoRole[] {
  return ["LEADER", "MEMBER", "ANSAR", ...(f.parentRole ? (["PARENT"] as const) : []), ...(f.partnerRole ? (["PARTNER"] as const) : [])];
}

export const JUDGE_EMAIL = "judge@demo.saff.app";

export function isDemoMode() {
  return process.env.DEMO_MODE === "true";
}
