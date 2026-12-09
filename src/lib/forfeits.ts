/**
 * Khidmah forfeits (SAFF_PLAN §4, plan.md D16): a fixed list of service to the masjid.
 * Nothing here moves money, food or treats between members (no maysir), and a
 * forfeit is private between the member and the leader. Scholar review before launch.
 */
export interface ForfeitTask {
  id: string;
  title: string;
  emoji: string;
  blurb: string;
}

export const FORFEITS: readonly ForfeitTask[] = [
  { id: "shoes", title: "Chief Shoe Officer", emoji: "👟", blurb: "Line up the shoe rack after the next jama'ah." },
  { id: "water", title: "Water Cooler Captain", emoji: "💧", blurb: "Fill the water cooler and stack the cups." },
  { id: "quran", title: "Quran Shelf Guardian", emoji: "📚", blurb: "Put every mushaf back and straighten the shelves." },
  { id: "sweep", title: "Courtyard Sweeper", emoji: "🧹", blurb: "Sweep the entrance or courtyard before Maghrib." },
  { id: "mats", title: "Taraweeh Mat Crew", emoji: "🧎", blurb: "Help roll out and tidy the prayer mats." },
  { id: "dua", title: "Dua Drop", emoji: "🤲", blurb: "Learn one short dua and recite it to your leader." },
];

export function forfeitById(id: string) {
  return FORFEITS.find((f) => f.id === id) ?? null;
}

export function forfeitByTitle(title: string) {
  return FORFEITS.find((f) => f.title === title) ?? null;
}
