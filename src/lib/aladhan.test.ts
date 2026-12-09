import { describe, expect, it, vi } from "vitest";
import fixture from "./__fixtures__/aladhan-london-2026-12-09.json";
import { aladhanUrl, fetchTimings, METHOD_IDS, parseAladhan, SCHOOL_IDS, stripTime } from "./aladhan";

// Recorded live on 9 Dec 2026: East London Mosque, Moonsighting (15), Hanafi (1)
describe("parseAladhan", () => {
  it("maps the recorded London payload", () => {
    const parsed = parseAladhan(fixture);
    expect(parsed.timings).toEqual({
      FAJR: "06:12",
      SUNRISE: "07:53",
      DHUHR: "11:53",
      ASR: "14:06",
      MAGHRIB: "15:51",
      ISHA: "17:27",
    });
    expect(parsed.timezone).toBe("Europe/London");
    expect(parsed.hijri).toEqual({ day: 29, month: "Jumādá al-ākhirah", year: 1448 });
  });

  it("strips zone suffixes Aladhan sometimes appends", () => {
    const withSuffix = structuredClone(fixture);
    withSuffix.data.timings.Fajr = "05:01 (BST)";
    expect(parseAladhan(withSuffix).timings.FAJR).toBe("05:01");
    expect(stripTime("5:07 (GMT)")).toBe("05:07");
  });

  it("rejects error responses and malformed times", () => {
    expect(() => parseAladhan({ code: 400, data: "Bad date" })).toThrow();
    const bad = structuredClone(fixture);
    bad.data.timings.Isha = "soon";
    expect(() => parseAladhan(bad)).toThrow();
  });
});

describe("method and school mapping", () => {
  it("uses Aladhan's ids", () => {
    expect(METHOD_IDS).toEqual({ KARACHI: 1, ISNA: 2, MWL: 3, UMM_AL_QURA: 4, MOONSIGHTING: 15 });
    expect(SCHOOL_IDS).toEqual({ STANDARD: 0, HANAFI: 1 });
  });

  it("builds the lat/lng timings URL with DD-MM-YYYY", () => {
    const url = aladhanUrl({ dateKey: "2026-12-09", lat: 51.5176, lng: -0.0653, method: "MOONSIGHTING", school: "HANAFI" });
    expect(url).toBe("https://api.aladhan.com/v1/timings/09-12-2026?latitude=51.5176&longitude=-0.0653&method=15&school=1");
    const detroit = aladhanUrl({ dateKey: "2027-02-08", lat: 42.3437, lng: -83.2107, method: "ISNA", school: "STANDARD" });
    expect(detroit).toContain("/08-02-2027?");
    expect(detroit).toContain("method=2&school=0");
  });
});

describe("fetchTimings", () => {
  it("parses a successful response", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(fixture), { status: 200 }));
    const parsed = await fetchTimings(
      { dateKey: "2026-12-09", lat: 51.5176, lng: -0.0653, method: "MOONSIGHTING", school: "HANAFI" },
      fetchImpl as unknown as typeof fetch,
    );
    expect(parsed.timings.ISHA).toBe("17:27");
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("throws on HTTP errors so callers can fall back to the cache", async () => {
    const fetchImpl = vi.fn(async () => new Response("rate limited", { status: 429 }));
    await expect(
      fetchTimings(
        { dateKey: "2026-12-09", lat: 0, lng: 0, method: "MWL", school: "STANDARD" },
        fetchImpl as unknown as typeof fetch,
      ),
    ).rejects.toThrow("429");
  });
});
