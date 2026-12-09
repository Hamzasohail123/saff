/**
 * Private comeback nudge (SAFF_PLAN §3.12, plan.md D15). The input is numbers only,
 * so the message can never name the person ahead.
 */
export interface ComebackInput {
  myPoints: number;
  myRank: number;
  /** Rank at the end of yesterday, or null if there's no history */
  rankYesterday: number | null;
  /** Points of every member ranked above me */
  pointsAbove: readonly number[];
  /** Missed the most recent closed prayer */
  missedLast: boolean;
}

export interface Comeback {
  text: string;
  gap: number;
  places: number;
  suggestion: { label: string; points: number };
}

const SUGGESTIONS = [
  { max: 4, label: "Quran after Asr", points: 4 },
  { max: 6, label: "Helping out at the masjid", points: 6 },
  { max: 10, label: "Bringing a friend to jama'ah", points: 10 },
] as const;
const JAMAAH = { label: "Fajr in jama'ah", points: 15 };

export function comebackMessage({ myPoints, myRank, rankYesterday, pointsAbove, missedLast }: ComebackInput): Comeback | null {
  const above = pointsAbove.filter((p) => p > myPoints).sort((a, b) => a - b);
  if (above.length === 0 || myRank <= 1) return null;
  const dropped = rankYesterday !== null && myRank > rankYesterday;
  if (!dropped && !missedLast) return null;

  // Aim to win back the places lost (at least one), then count everyone that gap passes
  const want = Math.min(above.length, Math.max(1, dropped ? myRank - rankYesterday! : 1));
  const gap = above[want - 1] - myPoints + 1;
  const places = above.filter((p) => p < myPoints + gap).length;
  const pick = SUGGESTIONS.find((s) => gap <= s.max);
  const suggestion = pick ? { label: pick.label, points: pick.points } : JAMAAH;
  return {
    text: `${gap} pts to climb ${places} ${places === 1 ? "place" : "places"}. ${suggestion.label} = +${suggestion.points}`,
    gap,
    places,
    suggestion,
  };
}
