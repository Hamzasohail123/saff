// Judge-facing demo accounts (created by prisma/seed.ts).

export type DemoRole = "LEADER" | "MEMBER" | "PARENT" | "ANSAR" | "PARTNER";

export const DEMO_ACCOUNTS: Record<DemoRole, { email: string; label: string; who: string }> = {
  LEADER: { email: "leader@demo.saff.app", label: "Leader", who: "Ustadh Bilal · runs the squad" },
  MEMBER: { email: "member@demo.saff.app", label: "Member", who: "Yusuf, 16 · in the row" },
  PARENT: { email: "parent@demo.saff.app", label: "Parent", who: "Tariq · rides and consent" },
  ANSAR: { email: "ansar@demo.saff.app", label: "Ansar", who: "Uncle Rashid · gives Eidi" },
  PARTNER: { email: "partner@demo.saff.app", label: "Partner", who: "Al-Noor Grill · sponsors suhoor" },
};

export const JUDGE_EMAIL = "judge@demo.saff.app";

export function isDemoMode() {
  return process.env.DEMO_MODE === "true";
}
