import { describe, expect, it } from "vitest";
import { clockMood, currentPrayerMood, isPrayerMood, prayerMoodScript, type MoodSlot } from "./prayer-theme";

// A London December day, as UTC instants
const day: MoodSlot[] = [
  { prayer: "FAJR", adhanAt: "2026-12-09T06:10:00Z" },
  { prayer: "DHUHR", adhanAt: "2026-12-09T11:53:00Z" },
  { prayer: "ASR", adhanAt: "2026-12-09T13:36:00Z" },
  { prayer: "MAGHRIB", adhanAt: "2026-12-09T15:51:00Z" },
  { prayer: "ISHA", adhanAt: "2026-12-09T17:35:00Z" },
];

const at = (iso: string) => new Date(iso);

describe("currentPrayerMood with slots", () => {
  it("is night before Fajr", () => {
    expect(currentPrayerMood(day, at("2026-12-09T04:00:00Z"))).toBe("isha");
  });

  it("switches exactly at adhan", () => {
    expect(currentPrayerMood(day, at("2026-12-09T06:09:59Z"))).toBe("isha");
    expect(currentPrayerMood(day, at("2026-12-09T06:10:00Z"))).toBe("fajr");
  });

  it("keeps the dawn sky through the morning", () => {
    expect(currentPrayerMood(day, at("2026-12-09T10:00:00Z"))).toBe("fajr");
  });

  it("follows each prayer through the day", () => {
    expect(currentPrayerMood(day, at("2026-12-09T12:00:00Z"))).toBe("dhuhr");
    expect(currentPrayerMood(day, at("2026-12-09T14:00:00Z"))).toBe("asr");
    expect(currentPrayerMood(day, at("2026-12-09T16:00:00Z"))).toBe("maghrib");
    expect(currentPrayerMood(day, at("2026-12-09T22:00:00Z"))).toBe("isha");
  });

  it("does not depend on slot order and accepts Date and number inputs", () => {
    const shuffled: MoodSlot[] = [
      { prayer: "ISHA", adhanAt: new Date("2026-12-09T17:35:00Z") },
      { prayer: "FAJR", adhanAt: Date.parse("2026-12-09T06:10:00Z") },
      { prayer: "ASR", adhanAt: "2026-12-09T13:36:00Z" },
    ];
    expect(currentPrayerMood(shuffled, at("2026-12-09T14:00:00Z"))).toBe("asr");
  });

  it("gives taraweeh the Isha sky", () => {
    const withTaraweeh: MoodSlot[] = [...day, { prayer: "TARAWEEH", adhanAt: "2026-12-09T18:00:00Z" }];
    expect(currentPrayerMood(withTaraweeh, at("2026-12-09T19:00:00Z"))).toBe("isha");
  });

  it("ignores invalid dates", () => {
    const broken: MoodSlot[] = [{ prayer: "DHUHR", adhanAt: "not a date" }, day[0]];
    expect(currentPrayerMood(broken, at("2026-12-09T12:00:00Z"))).toBe("fajr");
  });
});

describe("clock fallback", () => {
  it("uses clock bands when there are no slots", () => {
    const local = (h: number) => new Date(2026, 11, 9, h, 30);
    expect(currentPrayerMood(null, local(2))).toBe("isha");
    expect(currentPrayerMood([], local(5))).toBe("fajr");
    expect(currentPrayerMood(undefined, local(12))).toBe("dhuhr");
    expect(currentPrayerMood(null, local(16))).toBe("asr");
    expect(currentPrayerMood(null, local(18))).toBe("maghrib");
    expect(currentPrayerMood(null, local(23))).toBe("isha");
  });

  it("band edges", () => {
    expect(clockMood(3)).toBe("isha");
    expect(clockMood(4)).toBe("fajr");
    expect(clockMood(11)).toBe("dhuhr");
    expect(clockMood(15)).toBe("asr");
    expect(clockMood(20)).toBe("isha");
  });

  it("inline script agrees with clockMood", () => {
    for (let h = 0; h < 24; h++) {
      const body = { dataset: {} as Record<string, string> };
      const RealDate = Date;
      const FakeDate = class extends RealDate {
        getHours() {
          return h;
        }
      };
      new Function("document", "Date", prayerMoodScript)({ body }, FakeDate);
      expect(body.dataset.prayer).toBe(clockMood(h));
    }
  });
});

describe("isPrayerMood", () => {
  it("accepts only the five moods", () => {
    expect(isPrayerMood("fajr")).toBe(true);
    expect(isPrayerMood("isha")).toBe(true);
    expect(isPrayerMood("taraweeh")).toBe(false);
    expect(isPrayerMood(undefined)).toBe(false);
  });
});
