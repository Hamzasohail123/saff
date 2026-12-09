/**
 * Demo data for judges (plan.md checkpoint 7). Idempotent: every run deletes the
 * demo squads and demo users first, then rebuilds them. Times are computed from
 * "today" in each squad's timezone, so the history is always the last 14 days.
 *
 * Run: npm run db:seed (also runs after `npm run db:reset`).
 */
import { TZDate } from "@date-fns/tz";
import {
  PrismaClient,
  type AgeBand,
  type BonusCategory,
  type CheckInMethod,
  type ConsentStatus,
  type Prayer,
  type Role,
} from "@prisma/client";
import { hash } from "bcryptjs";

try {
  process.loadEnvFile?.(".env");
} catch {
  // No .env file: rely on the real environment
}

const db = new PrismaClient();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "saff-demo-2026";
const HISTORY_DAYS = 14;

// ---------------------------------------------------------------- helpers

type Clock = Partial<Record<Prayer, string>>;
const FIVE: Prayer[] = ["FAJR", "DHUHR", "ASR", "MAGHRIB", "ISHA"];
const OFFSETS = { FAJR: 20, DHUHR: 15, ASR: 10, MAGHRIB: 5, ISHA: 15 };

/** Deterministic PRNG so every seed produces the same story. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(1448);

function todayKey(tz: string) {
  const now = TZDate.tz(tz);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Shift a YYYY-MM-DD key by whole days (calendar math, no DST surprises). */
function addDays(key: string, days: number) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function weekday(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** A wall-clock time on a date in a timezone, as a UTC instant. */
function at(key: string, hhmm: string, tz: string, plusMinutes = 0) {
  const [y, m, d] = key.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  return new Date(new TZDate(y, m - 1, d, hh, mm + plusMinutes, tz).getTime());
}

function minutes(date: Date, n: number) {
  return new Date(date.getTime() + n * 60_000);
}

function points(prayer: Prayer, method: CheckInMethod) {
  if (method === "SCHOOL") return 5;
  return prayer === "FAJR" || prayer === "ISHA" ? 15 : 10;
}

// ---------------------------------------------------------------- people

interface Person {
  key: string;
  name: string;
  email?: string;
  username?: string;
  roles: Role[];
  ageBand: AgeBand;
  masjidApproved?: boolean;
  businessName?: string;
}

const PEOPLE: Person[] = [
  { key: "bilal", name: "Ustadh Bilal Ahmed", email: "leader@demo.saff.app", roles: ["LEADER"], ageBand: "ADULT_18_PLUS", masjidApproved: true },
  { key: "yusuf", name: "Yusuf Khan", email: "member@demo.saff.app", roles: ["MEMBER"], ageBand: "TEEN_13_17" },
  { key: "ibrahim", name: "Ibrahim Rahman", email: "ibrahim@demo.saff.app", roles: ["MEMBER"], ageBand: "TEEN_13_17" },
  { key: "zayd", name: "Zayd Hussain", email: "zayd@demo.saff.app", roles: ["MEMBER"], ageBand: "TEEN_13_17" },
  { key: "musa", name: "Musa Ali", email: "musa@demo.saff.app", roles: ["MEMBER"], ageBand: "TEEN_13_17" },
  { key: "hamza", name: "Hamza Siddiqui", email: "hamza@demo.saff.app", roles: ["MEMBER"], ageBand: "TEEN_13_17" },
  { key: "adam", name: "Adam Patel", email: "adam@demo.saff.app", roles: ["MEMBER"], ageBand: "ADULT_18_PLUS" },
  { key: "idris", name: "Idris Mahmood", email: "idris@demo.saff.app", roles: ["MEMBER"], ageBand: "TEEN_13_17" },
  { key: "omar", name: "Omar Khan", username: "omar.k", roles: ["MEMBER"], ageBand: "UNDER_13" },
  { key: "ayaan", name: "Ayaan Chowdhury", email: "ayaan@demo.saff.app", roles: ["MEMBER"], ageBand: "TEEN_13_17" },
  { key: "tariq", name: "Tariq Khan", email: "parent@demo.saff.app", roles: ["PARENT", "ANSAR"], ageBand: "ADULT_18_PLUS" },
  { key: "faisal", name: "Faisal Rahman", email: "faisal@demo.saff.app", roles: ["PARENT"], ageBand: "ADULT_18_PLUS" },
  { key: "imran", name: "Imran Siddiqui", email: "imran@demo.saff.app", roles: ["PARENT"], ageBand: "ADULT_18_PLUS" },
  { key: "rashid", name: "Uncle Rashid Mahmood", email: "ansar@demo.saff.app", roles: ["ANSAR"], ageBand: "ADULT_18_PLUS" },
  {
    key: "alnoor",
    name: "Hassan Qureshi",
    email: "partner@demo.saff.app",
    roles: ["PARTNER"],
    ageBand: "ADULT_18_PLUS",
    businessName: "Al-Noor Grill, Whitechapel",
  },
  { key: "judge", name: "Judge (Demo)", email: "judge@demo.saff.app", roles: ["LEADER", "MEMBER"], ageBand: "ADULT_18_PLUS", masjidApproved: true },
  // Brick Lane Isha Crew
  { key: "sulaiman", name: "Br. Sulaiman Mirza", email: "sulaiman@demo.saff.app", roles: ["LEADER"], ageBand: "ADULT_18_PLUS", masjidApproved: true },
  ...["Khalid Shah", "Rayyan Begum", "Sami Akhtar", "Tahir Iqbal", "Nabil Choudhury", "Bilal Uddin"].map((name, i) => ({
    key: `bl${i}`,
    name,
    email: `brick${i + 1}@demo.saff.app`,
    roles: ["MEMBER"] as Role[],
    ageBand: (i === 5 ? "ADULT_18_PLUS" : "TEEN_13_17") as AgeBand,
  })),
  // Dearborn Dawn Squad
  { key: "kareem", name: "Imam Kareem Haddad", email: "kareem@demo.saff.app", roles: ["LEADER"], ageBand: "ADULT_18_PLUS", masjidApproved: true },
  ...["Ali Bazzi", "Hassan Saad", "Mustafa Beydoun", "Jamal Ayoub", "Karim Fawaz", "Samir Hammoud", "Yahya Berry"].map((name, i) => ({
    key: `db${i}`,
    name,
    email: `dearborn${i + 1}@demo.saff.app`,
    roles: ["MEMBER"] as Role[],
    ageBand: (i === 6 ? "ADULT_18_PLUS" : "TEEN_13_17") as AgeBand,
  })),
];

// Children and their parents
const GUARDIANS: Record<string, string> = { yusuf: "tariq", omar: "tariq", ibrahim: "faisal", hamza: "imran" };

// ---------------------------------------------------------------- squads

interface SquadSpec {
  key: string;
  name: string;
  masjidName: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  meetPoint: string;
  method: "ISNA" | "MOONSIGHTING";
  asrSchool: "STANDARD" | "HANAFI";
  weekdayPrayers: Prayer[];
  weekendPrayers: Prayer[];
  inviteCode: string;
  leader: string;
  members: { key: string; rate: number; msa?: boolean }[];
  /** Static plausible December adhan times (local) */
  clock: Clock;
}

const SQUADS: SquadSpec[] = [
  {
    key: "elfs",
    name: "East London Fajr Squad",
    masjidName: "East London Mosque",
    city: "London",
    country: "United Kingdom",
    latitude: 51.5176,
    longitude: -0.0653,
    timezone: "Europe/London",
    meetPoint: "Whitechapel Station, Exit 2",
    method: "MOONSIGHTING",
    asrSchool: "HANAFI",
    weekdayPrayers: ["FAJR", "MAGHRIB", "ISHA"],
    weekendPrayers: FIVE,
    inviteCode: "ELFAJR",
    leader: "bilal",
    members: [
      { key: "yusuf", rate: 0.72 },
      { key: "ibrahim", rate: 0.88 },
      { key: "zayd", rate: 0.74 },
      { key: "musa", rate: 0.6 },
      { key: "hamza", rate: 0.82 },
      { key: "adam", rate: 0.7, msa: true },
      { key: "idris", rate: 0.62 },
      { key: "omar", rate: 0.55 },
      { key: "ayaan", rate: 0.5 },
      { key: "judge", rate: 0 },
    ],
    clock: { FAJR: "06:10", DHUHR: "11:53", ASR: "13:36", MAGHRIB: "15:51", ISHA: "17:35" },
  },
  {
    key: "blic",
    name: "Brick Lane Isha Crew",
    masjidName: "Brick Lane Mosque",
    city: "London",
    country: "United Kingdom",
    latitude: 51.5203,
    longitude: -0.0716,
    timezone: "Europe/London",
    meetPoint: "Outside Brick Lane Beigel Bake",
    method: "MOONSIGHTING",
    asrSchool: "HANAFI",
    weekdayPrayers: ["MAGHRIB", "ISHA"],
    weekendPrayers: ["ASR", "MAGHRIB", "ISHA"],
    inviteCode: "BRKLNE",
    leader: "sulaiman",
    members: [0, 1, 2, 3, 4, 5].map((i) => ({ key: `bl${i}`, rate: [0.8, 0.7, 0.65, 0.75, 0.55, 0.85][i] })),
    clock: { FAJR: "06:10", DHUHR: "11:53", ASR: "13:36", MAGHRIB: "15:51", ISHA: "17:35" },
  },
  {
    key: "dds",
    name: "Dearborn Dawn Squad",
    masjidName: "Islamic Center of America",
    city: "Dearborn, MI",
    country: "United States",
    latitude: 42.3437,
    longitude: -83.2107,
    timezone: "America/Detroit",
    meetPoint: "Ford Woods Park, Greenfield Rd entrance",
    method: "ISNA",
    asrSchool: "STANDARD",
    weekdayPrayers: ["FAJR", "MAGHRIB", "ISHA"],
    weekendPrayers: FIVE,
    inviteCode: "DRBDWN",
    leader: "kareem",
    members: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ key: `db${i}`, rate: [0.75, 0.8, 0.6, 0.7, 0.5, 0.65, 0.85][i] })),
    clock: { FAJR: "06:35", DHUHR: "12:20", ASR: "14:40", MAGHRIB: "17:05", ISHA: "18:35" },
  },
];

const CONSENT: Record<AgeBand, ConsentStatus> = {
  UNDER_13: "GUARDIAN_CONFIRMED",
  TEEN_13_17: "SELF_ATTESTED",
  ADULT_18_PLUS: "NOT_REQUIRED",
};

// ---------------------------------------------------------------- main

async function reset() {
  // Cascades remove members, slots, check-ins, pledges, rides, etc.
  const squads = await db.squad.deleteMany({ where: { isDemo: true } });
  // A judge on the demo Leader account may have started a real (non-demo) squad. Deleting that
  // leader would fail on the squad's foreign key, and deleting the squad would lose real members,
  // so such demo users are kept and refreshed in place instead.
  const kept = await db.user.findMany({ where: { isDemo: true, ledSquads: { some: { isDemo: false } } }, select: { id: true, email: true } });
  const keptIds = kept.map((u) => u.id);
  if (keptIds.length) {
    await db.parentScan.deleteMany({ where: { OR: [{ scannerId: { in: keptIds } }, { scannedId: { in: keptIds } }] } });
    await db.parentLink.deleteMany({ where: { OR: [{ parentAId: { in: keptIds } }, { parentBId: { in: keptIds } }] } });
  }
  const users = await db.user.deleteMany({ where: { isDemo: true, id: { notIn: keptIds } } });
  console.log(`Cleared ${squads.count} demo squads and ${users.count} demo users (kept ${kept.length} leading a real squad)`);
  return new Set(kept.map((u) => u.email).filter((e): e is string => !!e));
}

async function main() {
  const keptEmails = await reset();
  const passwordHash = await hash(DEMO_PASSWORD, 10);
  const now = new Date();

  // Users (guardians first so children can point at them)
  const ids: Record<string, string> = {};
  const ordered = [...PEOPLE].sort((a, b) => Number(a.key in GUARDIANS) - Number(b.key in GUARDIANS));
  for (const p of ordered) {
    const data = {
      name: p.name,
      email: p.email,
      username: p.username,
      passwordHash,
      roles: p.roles,
      ageBand: p.ageBand,
      guardianId: GUARDIANS[p.key] ? ids[GUARDIANS[p.key]] : undefined,
      avatarSeed: `${p.key}-saff`,
      isDemo: true,
      masjidApproved: p.masjidApproved ?? false,
      businessName: p.businessName,
    };
    const user = p.email && keptEmails.has(p.email) ? await db.user.update({ where: { email: p.email }, data }) : await db.user.create({ data });
    ids[p.key] = user.id;
  }

  const slotIndex: Record<string, string> = {}; // `${squad}:${date}:${prayer}` → slot id
  const squadIds: Record<string, string> = {};
  const misses: Record<string, string[]> = {}; // forced misses: member → slot keys

  // Story beats in the East London squad
  const elToday = todayKey("Europe/London");
  const forcedMiss = new Set([
    `yusuf:${addDays(elToday, -1)}:FAJR`, // comeback card + forfeit choice
    `musa:${addDays(elToday, -3)}:FAJR`, // forfeit done, awaiting leader
    `hamza:${addDays(elToday, -6)}:ISHA`, // forfeit already confirmed
  ]);
  const forcedHit = new Set([
    ...["MAGHRIB", "ISHA"].map((p) => `yusuf:${addDays(elToday, -1)}:${p}`),
    ...["DHUHR", "ASR"].map((p) => `yusuf:${addDays(elToday, -1)}:${p}`),
  ]);
  const excused = new Set([`zayd:${addDays(elToday, -5)}`]);

  // Yusuf also missed the most recent prayer whose window has closed, whatever the time
  // of day, so the judge sees his private comeback card and khidmah choice straight away
  const elSpec = SQUADS.find((s) => s.key === "elfs")!;
  for (const date of [elToday, addDays(elToday, -1)]) {
    const scheduled = [0, 6].includes(weekday(date)) ? elSpec.weekendPrayers : elSpec.weekdayPrayers;
    const closed = scheduled.filter((p) => minutes(at(date, elSpec.clock[p]!, elSpec.timezone), OFFSETS[p as keyof typeof OFFSETS] + 20) < now);
    if (closed.length) {
      forcedMiss.add(`yusuf:${date}:${closed[closed.length - 1]}`);
      break;
    }
  }

  for (const spec of SQUADS) {
    const today = todayKey(spec.timezone);
    const squad = await db.squad.create({
      data: {
        name: spec.name,
        masjidName: spec.masjidName,
        city: spec.city,
        country: spec.country,
        latitude: spec.latitude,
        longitude: spec.longitude,
        timezone: spec.timezone,
        meetPoint: spec.meetPoint,
        method: spec.method,
        asrSchool: spec.asrSchool,
        iqamahOffsets: OFFSETS,
        weekdayPrayers: spec.weekdayPrayers,
        weekendPrayers: spec.weekendPrayers,
        weekendDays: [0, 6],
        inviteCode: spec.inviteCode,
        isDemo: true,
        leaderId: ids[spec.leader],
        members: {
          create: [
            { userId: ids[spec.leader], isLeader: true, consentStatus: "NOT_REQUIRED" },
            ...spec.members.map((m) => {
              const person = PEOPLE.find((p) => p.key === m.key)!;
              const guarded = m.key in GUARDIANS;
              return {
                userId: ids[m.key],
                isMsaLead: m.msa ?? false,
                consentStatus: guarded ? ("GUARDIAN_CONFIRMED" as const) : CONSENT[person.ageBand],
                joinedAt: at(addDays(today, -HISTORY_DAYS), "12:00", spec.timezone),
              };
            }),
          ],
        },
        challenges: {
          create: [
            // Day 12 of 30 today
            { title: "Rajab Warm-up", startDate: addDays(today, -11), days: 30, taraweeh: false },
            ...(spec.key === "elfs"
              ? [{ title: "Ramadan 1448 Jama'ah Challenge", startDate: "2027-02-08", days: 30, taraweeh: true, eidDate: "2027-03-09" }]
              : []),
          ],
        },
      },
    });
    squadIds[spec.key] = squad.id;

    // Slots for the last 14 days including today, and check-ins for closed windows
    const checkIns: { slotId: string; userId: string; method: CheckInMethod; points: number; createdAt: Date }[] = [];
    for (let back = HISTORY_DAYS - 1; back >= 0; back--) {
      const date = addDays(today, -back);
      const weekend = [0, 6].includes(weekday(date));
      const scheduled = weekend ? spec.weekendPrayers : spec.weekdayPrayers;
      for (const prayer of scheduled) {
        const adhanAt = at(date, spec.clock[prayer]!, spec.timezone);
        const iqamahAt = minutes(adhanAt, OFFSETS[prayer as keyof typeof OFFSETS]);
        const slot = await db.prayerSlot.create({ data: { squadId: squad.id, date, prayer, adhanAt, iqamahAt } });
        slotIndex[`${spec.key}:${date}:${prayer}`] = slot.id;

        const closed = minutes(iqamahAt, 20) < now;
        if (!closed) continue;
        for (const m of spec.members) {
          const beat = `${m.key}:${date}:${prayer}`;
          if (excused.has(`${m.key}:${date}`)) continue;
          if (forcedMiss.has(beat)) {
            (misses[m.key] ??= []).push(slot.id);
            continue;
          }
          const roll = rand();
          if (!forcedHit.has(beat) && roll >= m.rate) continue;
          const method: CheckInMethod = rand() < 0.15 ? "ROLLCALL" : "QR";
          checkIns.push({
            slotId: slot.id,
            userId: ids[m.key],
            method,
            points: points(prayer, method),
            createdAt: minutes(iqamahAt, 4 + Math.floor(rand() * 12)),
          });
        }
      }
    }
    await db.checkIn.createMany({ data: checkIns });
    console.log(`${spec.name}: ${checkIns.length} check-ins over ${HISTORY_DAYS} days`);
  }

  // ------------------------------------------------ East London story details
  const el = squadIds.elfs;
  const leader = ids.bilal;

  await db.excuse.create({
    data: { squadId: el, userId: ids.zayd, date: addDays(elToday, -5), reason: "Family trip to Birmingham", setById: leader },
  });

  const bonuses: [string, number, BonusCategory, number, string | null][] = [
    ["ibrahim", -2, "QURAN", 4, "Read Surah Al-Kahf after Asr"],
    ["hamza", -3, "HELPED", 6, "Stacked the chairs after the halaqah"],
    ["zayd", -4, "MEMORISED", 8, "Memorised Surah Al-Mulk"],
    ["adam", -6, "BROUGHT_FRIEND", 10, "Brought his uni mate to Isha"],
    ["musa", -1, "HALAQAH", 4, "Stayed for the Thursday halaqah"],
    ["yusuf", -7, "QURAN", 6, "A juz in the masjid after Fajr"],
    ["idris", -8, "SPECIAL", 2, "First Fajr in jama'ah, mashaAllah"],
    ["ayaan", -2, "HELPED", 4, "Helped set up the water cooler"],
    ["ibrahim", -9, "MEMORISED", 6, "Learned the dua for entering the masjid"],
  ];
  await db.bonusAward.createMany({
    data: bonuses.map(([who, back, category, pts, note]) => ({
      squadId: el,
      userId: ids[who],
      date: addDays(elToday, back),
      category,
      points: pts,
      note,
      byLeaderId: leader,
      createdAt: at(addDays(elToday, back), "19:00", "Europe/London"),
    })),
  });

  // Forfeits: Musa's is done and waiting for the leader; Hamza's was confirmed
  await db.forfeit.create({
    data: { squadId: el, userId: ids.musa, slotId: misses.musa[0], task: "Chief Shoe Officer", status: "DONE_BY_MEMBER" },
  });
  await db.forfeit.create({
    data: {
      squadId: el,
      userId: ids.hamza,
      slotId: misses.hamza[0],
      task: "Water Cooler Captain",
      status: "CONFIRMED",
      confirmedAt: at(addDays(elToday, -5), "18:30", "Europe/London"),
    },
  });

  // Hamza prayed Dhuhr in his school prayer room; Adam (MSA lead) hasn't confirmed yet
  await db.schoolCheckInRequest.create({ data: { squadId: el, userId: ids.hamza, date: elToday, prayer: "DHUHR" } });

  // "I'm going" pings for the next prayer today, if there is one left
  const todaySlots = await db.prayerSlot.findMany({ where: { squadId: el, date: elToday }, orderBy: { adhanAt: "asc" } });
  const nextSlot = todaySlots.find((s) => s.iqamahAt > now);
  if (nextSlot) {
    await db.goingPing.createMany({
      data: [
        { slotId: nextSlot.id, userId: ids.ibrahim, mode: "WALK" },
        { slotId: nextSlot.id, userId: ids.hamza, mode: "WALK" },
        { slotId: nextSlot.id, userId: ids.adam, mode: "DRIVE" },
      ],
    });
  }

  // Pledges
  await db.pledge.createMany({
    data: [
      {
        squadId: el,
        giverId: ids.rashid,
        giverType: "ANSAR",
        kind: "EIDI",
        description: "£10 Eidi for every brother who hits 30 days",
        trigger: "MILESTONE",
        milestoneDays: 30,
        status: "APPROVED",
        approvedById: leader,
      },
      {
        squadId: el,
        giverId: ids.rashid,
        giverType: "ANSAR",
        kind: "ITEM",
        description: "A box of Medjool dates at 7 days",
        trigger: "MILESTONE",
        milestoneDays: 7,
        status: "APPROVED",
        approvedById: leader,
      },
      {
        squadId: el,
        giverId: ids.alnoor,
        giverType: "PARTNER",
        kind: "MEAL",
        mealType: "SUHOOR",
        description: "Suhoor platters for the whole squad",
        trigger: "SQUAD_NIGHT",
        targetDate: addDays(elToday, 3),
        targetCount: 8,
        status: "APPROVED",
        approvedById: leader,
      },
      {
        squadId: el,
        giverId: ids.tariq,
        giverType: "FAMILY",
        kind: "ITEM",
        description: "A new prayer cap and miswak",
        trigger: "MILESTONE",
        milestoneDays: 7,
        recipientUserId: ids.yusuf,
        status: "PENDING_APPROVAL",
      },
    ],
  });

  // Saath Chalo: Tariq and Faisal met at the masjid and scanned each other
  await db.parentScan.createMany({
    data: [
      { scannerId: ids.tariq, scannedId: ids.faisal, createdAt: at(addDays(elToday, -10), "18:00", "Europe/London") },
      { scannerId: ids.faisal, scannedId: ids.tariq, createdAt: at(addDays(elToday, -10), "18:01", "Europe/London") },
    ],
  });
  const [a, b] = [ids.tariq, ids.faisal].sort();
  await db.parentLink.create({
    data: { parentAId: a, parentBId: b, verifiedAt: at(addDays(elToday, -10), "18:01", "Europe/London") },
  });

  // Faisal takes Omar to tonight's Isha; Tariq approved it this afternoon
  const isha = slotIndex[`elfs:${elToday}:ISHA`];
  const approvedAt = minutes(now, -60);
  await db.ride.create({
    data: {
      squadId: el,
      slotId: isha,
      childId: ids.omar,
      requesterId: ids.tariq,
      driverId: ids.faisal,
      status: "APPROVED",
      approvedAt,
      timeline: {
        REQUESTED: minutes(now, -180).toISOString(),
        OFFERED: minutes(now, -120).toISOString(),
        APPROVED: approvedAt.toISOString(),
      },
    },
  });

  console.log(`Seeded ${PEOPLE.length} demo users. Password for every demo account: ${DEMO_PASSWORD === "saff-demo-2026" ? DEMO_PASSWORD : "(DEMO_PASSWORD)"}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
