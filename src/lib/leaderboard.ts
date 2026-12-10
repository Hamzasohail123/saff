/** Ranking rules for the in-squad leaderboard and squad vs squad (plan.md D14). Pure. */

export interface Scored {
  id: string;
  name: string;
  points: number;
}

/**
 * Highest points first; ties share a rank (1, 1, 3) and are listed by name so the
 * order is stable between refreshes.
 */
export function rankRows<T extends Scored>(rows: readonly T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  let rank = 0;
  return sorted.map((row, i) => {
    if (i === 0 || row.points !== sorted[i - 1].points) rank = i + 1;
    return { ...row, rank };
  });
}

export interface PointsRow {
  key: string;
  points: number;
}

/**
 * Points per key (user or squad). Bonus rows are only added when the bonus switch
 * is on, so totals match what people can see (SAFF_SIMPLIFY.md §2).
 */
export function sumPoints(checkIns: readonly PointsRow[], bonuses: readonly PointsRow[], includeBonus: boolean): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of includeBonus ? [...checkIns, ...bonuses] : checkIns) out.set(r.key, (out.get(r.key) ?? 0) + r.points);
  return out;
}

export interface SquadTotalInput {
  id: string;
  name: string;
  city: string;
  total: number;
  members: number;
}

/** What other squads ever see: squad-level numbers only, no user fields. */
export interface SquadVsSquadRow {
  id: string;
  name: string;
  city: string;
  total: number;
  perMember: number;
  rank: number;
  isMine: boolean;
}

/** Ranked by points per member so a small squad can beat a big one. */
export function squadVsSquad(squads: readonly SquadTotalInput[], mineId?: string): SquadVsSquadRow[] {
  const rows = squads.map((s) => ({
    id: s.id,
    name: s.name,
    city: s.city,
    total: s.total,
    perMember: s.members > 0 ? Math.round((s.total / s.members) * 10) / 10 : 0,
  }));
  rows.sort((a, b) => b.perMember - a.perMember || b.total - a.total || a.name.localeCompare(b.name));
  let rank = 0;
  return rows.map((r, i) => {
    if (i === 0 || r.perMember !== rows[i - 1].perMember) rank = i + 1;
    return { id: r.id, name: r.name, city: r.city, total: r.total, perMember: r.perMember, rank, isMine: r.id === mineId };
  });
}
