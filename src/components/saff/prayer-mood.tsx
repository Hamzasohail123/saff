"use client";

import { useEffect } from "react";
import { currentPrayerMood, type MoodSlot, type PrayerMood } from "@/lib/prayer-theme";

export interface PrayerMoodSyncProps {
  /** Today's slots for the user's squad. Null/omitted uses the clock fallback. */
  slots?: MoodSlot[] | null;
  /** Force a mood (the /design gallery, previews). */
  mood?: PrayerMood | null;
}

/** Keeps body[data-prayer] in step with the current prayer, re-checking every minute. */
export function PrayerMoodSync({ slots = null, mood = null }: PrayerMoodSyncProps) {
  useEffect(() => {
    const apply = () => {
      document.body.dataset.prayer = mood ?? currentPrayerMood(slots, new Date());
    };
    apply();
    if (mood) return;
    const id = window.setInterval(apply, 60_000);
    return () => window.clearInterval(id);
  }, [slots, mood]);

  return null;
}
