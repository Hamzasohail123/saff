/**
 * Short intention reminders shown on check-in success and the points screens.
 * Wording is paraphrased from sunnah.com and must be reviewed by a scholar before
 * any public launch (SAFF_PLAN §4).
 */
export interface Niyyah {
  arabic?: string;
  english: string;
  source: { label: string; href?: string };
}

export const NIYYAH_LINES: readonly Niyyah[] = [
  {
    arabic: "صَلَاةُ الْجَمَاعَةِ أَفْضَلُ مِنْ صَلَاةِ الْفَذِّ بِسَبْعٍ وَعِشْرِينَ دَرَجَةً",
    english: "Prayer in congregation is twenty-seven times better than praying alone.",
    source: { label: "Sahih al-Bukhari 645", href: "https://sunnah.com/bukhari:645" },
  },
  {
    english: "Give glad tidings to those who walk to the masjid in the dark: full light on the Day of Resurrection.",
    source: { label: "Sunan Abi Dawud 561", href: "https://sunnah.com/abudawud:561" },
  },
  {
    english: "Among the seven in Allah's shade: a young man raised in worship, and a man whose heart is attached to the masjid.",
    source: { label: "Sahih al-Bukhari 660", href: "https://sunnah.com/bukhari:660" },
  },
  {
    arabic: "إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ",
    english: "Actions are only by intentions.",
    source: { label: "Sahih al-Bukhari 1", href: "https://sunnah.com/bukhari:1" },
  },
  {
    english: "Whoever goes to the masjid morning or evening, Allah prepares a place for him in Paradise each time.",
    source: { label: "Sahih al-Bukhari 662", href: "https://sunnah.com/bukhari:662" },
  },
  {
    english: "For Allah, not for the streak. The points just help us show up together.",
    source: { label: "A Saff reminder" },
  },
];

/** A stable line for a given key (slot id, date), so a page doesn't flip between renders. */
export function niyyahFor(key: string): Niyyah {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return NIYYAH_LINES[h % NIYYAH_LINES.length];
}
