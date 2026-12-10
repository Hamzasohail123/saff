# Saff (صف, "the row")

An imam or community leader starts a squad, young people walk to the masjid together, check in with the leader's live code, and the whole squad's streak grows. Supporters (elders, families and local halal businesses) back them with Eidi, iftar and suhoor.

By default Saff shows only the core, made simple for kids and elders: squads, "I'm going", QR check-in, points and streaks, Supporter gifts and Eid Day. The other features below are still in the code and switch on from `.env` (see [Feature switches](#feature-switches)).

Built for the BuildGood Ramadan Buildathon 2026 (Productivity track). The metric is jama'ah prayers attended per week. The demo runs a Rajab warm-up in December, and the Ramadan 1448 Jama'ah Challenge starts on 8 Feb 2027 with taraweeh and an Eid Day on 9 Mar 2027.

## What it does

- **Squads.** A leader sets the masjid, a meeting point (with an "Open in Google Maps" link), the calculation method, the Asr school, iqamah offsets, and which prayers count on weekdays and weekends. Prayer times come from the [Aladhan API](https://aladhan.com/prayer-times-api), fetched on the server and cached once per squad per day.
- **Invites.** A 6-character code, a share link and a WhatsApp button. 13–17s tick a guardian-consent box. Under-13s join through a parent's account (`FEATURE_PARENT_ROLE=true`), or by default with their guardian's email and consent tick.
- **"I'm going".** Walk or drive, with a live count before each prayer.
- **Check-in.** A rotating HMAC-signed QR on the leader's phone (new code every 30 s, valid from adhan to iqamah + 20 min), scanned with the normal camera. Roll call is the fallback. School/uni prayer-room check-ins are confirmed by an MSA lead.
- **Points and streaks.** 10 per jama'ah, +5 for Fajr and Isha, 5 for school. Leaders award 2/4/6/8/10 bonus points (Quran, memorising, helping, bringing a friend, halaqah), capped each day at that day's jama'ah points. Personal and squad streaks, a crescent that fills over the 30 days.
- **Leaderboards.** Everyone in the squad sees points and ranks. Squad vs squad shows totals only.
- **Comeback and khidmah.** A private nudge after a drop ("11 pts to climb 1 place. Fajr in jama'ah = +15") that never names anyone. A miss leads to a private service task ("Chief Shoe Officer"), confirmed by the leader.
- **Pledges and rewards.** Ansar (elders), Partners (halal restaurants) and parents pledge Eidi, a meal or a gift for a milestone (7/30/40 days), a squad night headcount, or Eid. The leader approves each pledge; members see "🎁 N rewards waiting". Givers only ever see the squad name and headcounts.
- **Eid Day.** Members see what they earned and a shareable certificate (PNG). The leader ticks off hand-overs, and givers tap "Given". A thank-you wall thanks the givers and never lists youth.
- **Saath Chalo rides.** Two parents connect by scanning each other's code in person. A parent asks for a ride for their child; only a connected parent can offer; the child's parent approves each ride. Status goes Picked up → At masjid (set automatically when the child checks in) → Dropped home. No chat, no tracking, and either parent can block.
- **Night to Dawn design.** The sky, gradients and accent follow the current prayer. Dark by default with a light mode, reduced-motion support, installable PWA.

## Run it locally

Requirements: Node 20+, npm, Docker (for Postgres).

```bash
# 1. Postgres on port 5433
docker run -d --name saff-postgres --restart unless-stopped \
  -e POSTGRES_USER=saff -e POSTGRES_PASSWORD=saff -e POSTGRES_DB=saff \
  -p 5433:5432 -v saff-pgdata:/var/lib/postgresql/data postgres:16
# (afterwards: docker start saff-postgres)

# 2. Env
cp .env.example .env
# replace each "change-me" with: openssl rand -base64 32

# 3. Install, create the tables, seed the demo data
npm install
npx prisma migrate dev
npm run db:seed

# 4. Dev server on http://localhost:3100
npm run dev
```

`npx prisma migrate dev` applies the migrations in `prisma/migrations` to the database in `DATABASE_URL`. `npm run db:seed` can be re-run at any time: it clears and recreates the demo users and squads. `npm run db:reset` drops everything, re-applies the migrations and seeds in one step.

The container's `saff`/`saff` credentials are local development defaults only. Use your own for anything shared.

### Environment variables

| Name | What it's for |
|---|---|
| `DATABASE_URL` | Postgres connection string. Local: `postgresql://saff:saff@localhost:5433/saff` |
| `SESSION_SECRET` | Signs the `saff_session` cookie (HS256 JWT) |
| `QR_SECRET` | Signs the rotating check-in codes |
| `RIDE_LINK_SECRET` | Signs the 5-minute parent connection codes |
| `APP_URL` | Base URL encoded in QR codes, e.g. `http://localhost:3100` |
| `DEMO_MODE` | `true` shows the one-tap demo role switcher on the login page |
| `DEMO_PASSWORD` | Password of every seeded demo account (default `saff-demo-2026`) |

Optional, used only by the test and Lighthouse scripts: `PW_PROD` (`1` builds and runs Playwright against `next start`, `start` reuses an existing build), `CHROME_PATH`, `LH_CPU`, `LH_CHROME_FLAGS`, `LH_EXTRA`. They are listed, commented out, at the bottom of `.env.example`.

### Feature switches

Saff shows a small core by default: squads, "I'm going", QR check-in and roll call, points, streaks and the in-squad leaderboard, Supporter gifts (Eidi, iftar, suhoor) and Eid Day with the certificate and thank-you wall. Everything else is behind a switch in `.env`, and every switch is off by default.

| Switch | Turns on |
|---|---|
| `FEATURE_BONUS_POINTS` | Leader bonus points (2/4/6/8/10). When off, bonus points are left out of every total and leaderboard |
| `FEATURE_COMEBACK` | The private comeback message on the leaderboard |
| `FEATURE_FORFEITS` | Khidmah tasks after a missed prayer |
| `FEATURE_SCHOOL_CHECKIN` | School/uni prayer-room check-ins |
| `FEATURE_RIDES` | Saath Chalo rides and the parent QR connection. Needs `FEATURE_PARENT_ROLE=true` too, because rides are between Parent accounts |
| `FEATURE_SQUAD_VS_SQUAD` | The squad-vs-squad leaderboard tab |
| `FEATURE_PARENT_ROLE` | The separate Parent role (children, per-child gifts, parent Eid view) |
| `FEATURE_PARTNER_ROLE` | The separate Partner (business) role |

Rules:

- Only the exact value `true` turns a switch on. Anything else, including `TRUE`, `1` or an empty value, counts as off.
- The switches are read on the server only, in `src/lib/features.ts`. Never add a `NEXT_PUBLIC_` copy.
- When a switch is off, the feature disappears from menus, tabs, cards and the demo role switcher, its pages show "Page not found", and its server actions refuse with "This feature is switched off".
- No data is deleted and the database schema does not change. Turning a switch back on shows the old data again.
- The app reads the switches when it starts. Restart `npm run dev` or `npm start` after a change. On Vercel, change the environment variable, then redeploy.
- With the Parent and Partner roles off, parents, elders and businesses all use the **Supporter** role (stored as Ansar). Existing Parent and Partner accounts are shown as Supporters and give gifts the same way.
- **Under-13s with the Parent role off.** A child signs up with a username (no email) together with a parent or guardian, who enters their own email and ticks "I'm their parent or guardian and I agree". The same guardian email and tick are asked again when the child joins a squad, and the membership is stored as guardian-attested. This is a demo-grade fallback. Before any public launch, turn on `FEATURE_PARENT_ROLE=true` so under-13s can only be added from a parent's own account (the COPPA-grade path).

### Neon and Vercel (production)

Production runs on Vercel with Neon Postgres (project linked in `.neon`, config in `neon.ts`).

- `DATABASE_URL` is Neon's **pooled** string (host ends in `-pooler`). The app queries through a node-postgres `Pool` and `@prisma/adapter-pg` (`src/lib/db.ts`), with `attachDatabasePool` from `@vercel/functions` so Vercel Fluid compute releases idle connections.
- `DATABASE_URL_UNPOOLED` is the **direct** string (same host without `-pooler`). Prisma Migrate uses it through `directUrl` in `prisma/schema.prisma`. Locally, set both to the same value.
- Apply migrations and demo data to Neon: `npx prisma migrate deploy`, then `npm run db:seed` (with both URLs pointing at Neon).
- Vercel needs these environment variables: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `SESSION_SECRET`, `QR_SECRET`, `RIDE_LINK_SECRET`, `APP_URL` (the deployed URL), `DEMO_MODE`, `DEMO_PASSWORD`. `postinstall` runs `prisma generate`.
- Smoke test the deployed site (demo login, QR check-in write, forged token): `LIVE_URL=https://your-app.vercel.app npx playwright test -c playwright.live.config.ts`.

## Demo accounts (judges)

Open `/login` and tap one of the demo buttons (Leader, Youth and Supporter by default), or log in with these (password `saff-demo-2026`):

| Role | Login | Who |
|---|---|---|
| Leader | `leader@demo.saff.app` | Ustadh Bilal, runs East London Fajr Squad (masjid-approved) |
| Youth (stored as Member) | `member@demo.saff.app` | Yusuf, 16. With `FEATURE_COMEBACK` / `FEATURE_FORFEITS` on, he also has a comeback card and a khidmah to pick |
| Supporter (stored as Ansar) | `ansar@demo.saff.app` | Uncle Rashid, gives Eidi |
| Parent | `parent@demo.saff.app` | Tariq, father of Yusuf and Omar. Demo button only when `FEATURE_PARENT_ROLE=true`; otherwise he logs in as a Supporter |
| Partner | `partner@demo.saff.app` | Al-Noor Grill, Whitechapel, sponsors suhoor. Demo button only when `FEATURE_PARTNER_ROLE=true`; otherwise shown as a Supporter |
| Judge | `judge@demo.saff.app` | Leader + Youth roles in one account |

Other seeded logins: `faisal@demo.saff.app` (parent connected to Tariq, drives Omar), `imran@demo.saff.app` (parent not yet connected), `omar.k` (Omar, 12, added by his father), `sulaiman@demo.saff.app` and `kareem@demo.saff.app` (leaders of the two other squads).

A 2-minute loop (default switches):

1. **Leader** → Home → Start a squad: squad name, masjid, meeting point → **Create squad** (prayer times fill in; Advanced holds the rest). Or use the seeded East London Fajr Squad (code `ELFAJR`).
2. **Youth** → open `/join/<code>` (or type the code on Home) → Join the squad → Home → **I'm going** (Walk).
3. **Leader** → Check-in → turn on **Demo: open window now**. The live QR appears.
4. **Youth** → Check-in → **Demo: scan the leader's code** → celebration, points and the lantern streak; Squad → Leaderboard.
5. **Supporter** → Rewards → **Offer a gift** → Eidi → the squad → describe it → Offer gift. Then the same with **Iftar**.
6. **Leader** → Home → Approve gifts → approve both under "Gifts to approve".
7. **Youth** → Rewards shows "🎁 N rewards waiting" → Eid Day → **Demo: Preview Eid Day** → certificate → Share.

With the switches on, the leader also confirms khidmah tasks and awards bonuses, and Parent accounts share rides (Home → Saath Chalo → ask a ride for Omar; log in as Faisal to offer it; back as Tariq to approve).

Demo-only switches appear only on demo squads and demo accounts, and the server re-checks that before acting. Everything on a demo account carries a gold "Demo data" banner.

The demo password is public, so don't use a demo account to start a real squad: anyone with the password could run it. Sign up with your own account instead.

## Commands

| Purpose | Command |
|---|---|
| Dev server (port 3100) | `npm run dev` |
| Lint | `npm run lint` (`eslint .`) |
| Typecheck | `npm run typecheck` |
| Unit tests (Vitest) | `npm test` |
| Build | `npm run build` |
| All of the above | `npm run check` |
| E2E (Playwright, starts the dev server) | `npm run test:e2e` (switches as in `.env`) |
| E2E with every feature switch on | `npm run test:e2e:all-on` (stop any server on :3100 first) |
| Screenshots at 390×844, dark and light | `npm run screenshots` → `artifacts/screenshots/` |
| Reset and seed the database | `npm run db:reset` (seed only: `npm run db:seed`) |
| Lighthouse on `/login` and `/home` | `npm run build && node scripts/lighthouse.mjs` → `artifacts/lh-*.json` |
| Regenerate PWA icons / certificate mark | `npm run icons` / `node scripts/generate-cert-mark.mjs` |

## Tech stack

- **Next.js 16.5** (App Router, Server Actions and Route Handlers, Turbopack, Cache Components), **React 19**, **TypeScript** (strict). One app for frontend and backend.
- **PostgreSQL** with **Prisma 6**. Local Docker now, Neon later.
- **Tailwind CSS v4**, **shadcn/ui** on Base UI, **Framer Motion**, **lucide-react**, **sonner**, **next-themes**.
- Auth: **bcryptjs** password hashes and a **jose** HS256 session cookie (httpOnly, SameSite=Lax), route protection in `src/proxy.ts`.
- **qrcode** for QR images and Node `crypto` HMAC for check-in and parent-link tokens.
- **Aladhan API** for prayer times, **date-fns** + **@date-fns/tz** for time zones.
- **DiceBear** "notionists" avatars, served as cached SVGs from `/avatar/<seed>.svg`. No photo uploads.
- **next/og** (Satori) for the Eid certificate PNG, with fonts in `assets/fonts` (Amiri, Plus Jakarta Sans and Inter, all under the SIL Open Font License). The Arabic "صف" mark is pre-rendered with **sharp**, because Satori can't shape Arabic.
- **Vitest** for rules (QR tokens, windows, points, caps, streaks, leaderboards, comeback text, rewards, ride states, link tokens) and **Playwright** for end-to-end flows and screenshots.

## Tools used

For the submission note:

- **Kiro** (AI agent): research, planning, implementation, tests, screenshot and accessibility reviews.
- **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui** (Base UI), **Framer Motion**, **lucide-react**.
- **PostgreSQL 16** in Docker, **Prisma 6** (Neon-ready).
- **Aladhan API** (prayer times), **date-fns** / **@date-fns/tz**.
- **jose**, **bcryptjs**, Node `crypto` (sessions, passwords, signed QR codes).
- **qrcode**, **DiceBear**, **next/og** (Satori), **sharp**.
- **Vitest**, **Playwright**, **Lighthouse**, **ESLint**.
- Fonts: Plus Jakarta Sans, Inter, Amiri (SIL Open Font License).

## Safety and fiqh rules (enforced in code)

- **No gambling (maysir).** Forfeits are a fixed list of khidmah tasks. No forfeit, pledge or reward moves money, food or treats between members.
- **No shaming (Qur'an 49:11).** Misses, forfeits and excuses are only ever loaded for the member themself or their leader. Squad views, leaderboards and squad vs squad never show them.
- **Rewards come from third parties** (leader, Ansar, Partner, family) and are tied to milestones, not paid per prayer. No payments in the app.
- **Givers see squad names and headcounts only**, never youth names. The thank-you wall names givers and never lists or ranks youth; pledges set aside for one child stay off it.
- **No messaging** between adults and minors, or anyone. Rides say "coordinate in person".
- **No location data.** Only the masjid's coordinates are stored; the app never calls the geolocation API.
- **Children's privacy.** With `FEATURE_PARENT_ROLE=true`, under-13s exist only as accounts created by a parent (COPPA). With it off (the default), an under-13 signs up with a username and no email, and a parent or guardian gives their email and ticks consent at signup and again at join (guardian-attested; turn the Parent role on before a public launch). 13–17s record guardian consent (UK/EU GDPR). Avatars are generated, never photos.
- **Leaders carry a "masjid-approved" badge** field, standing in for DBS (UK) or background checks (US).
- **Rides** need an in-person, two-way QR connection between parents, the child's parent approves each ride, and either parent can block the other.
- Certificates can only be fetched by the member, their guardian or their squad leader; anyone else gets a 404.

### Scholar review before any public launch

The hadith wording shown in the app (check-in, leaderboard and thank-you wall lines in `src/lib/niyyah.ts` and `src/app/(app)/wall/page.tsx`), the khidmah list (`src/lib/forfeits.ts`), and any prizes for adult members must be reviewed by a qualified scholar before public launch.
