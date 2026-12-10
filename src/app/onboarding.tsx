"use client";

import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CrescentProgress } from "@/components/saff/crescent-progress";
import { LanternStreak } from "@/components/saff/lantern-streak";
import { PointsPill } from "@/components/saff/points-pill";
import { RewardChest } from "@/components/saff/reward-chest";
import { SaffRow } from "@/components/saff/saff-row";
import { cn } from "@/lib/utils";

const SQUAD = ["ibrahim", "zayd", "musa", "hamza"].map((n) => ({ id: n, name: "", avatarSeed: `${n}-onboard` }));

function Finder({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={7} height={7} rx={1.4} />
      <rect x={1} y={1} width={5} height={5} rx={1} fill="#fff" />
      <rect x={2} y={2} width={3} height={3} rx={0.6} />
    </g>
  );
}

/** Decorative QR-like tile: finder squares plus a fixed pseudo-random pattern. */
function MockQr() {
  const n = 21;
  const cells: ReactNode[] = [];
  const finder = (x: number, y: number) => x < 7 && y < 7;
  const inFinder = (x: number, y: number) => finder(x, y) || finder(n - 1 - x, y) || finder(x, n - 1 - y);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (inFinder(x, y)) continue;
      if (((x * 7 + y * 13 + x * y) % 5) % 2 === 0) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  }
  return (
    <div className="rounded-3xl bg-white p-3 shadow-[0_0_0_4px_#10b981,0_18px_40px_-12px_rgb(16_185_129/0.8)]">
      <svg viewBox={`0 0 ${n} ${n}`} className="size-32 fill-midnight" aria-hidden shapeRendering="crispEdges">
        {cells}
        <Finder x={0} y={0} />
        <Finder x={n - 7} y={0} />
        <Finder x={0} y={n - 7} />
      </svg>
    </div>
  );
}

interface Card {
  kicker: string;
  title: string;
  /** Small Arabic word next to the title, e.g. "jama'ah" */
  arabic?: string;
  body: string;
  art: ReactNode;
}

const CARDS: Card[] = [
  {
    kicker: "Step 1",
    title: "Join a squad",
    body: "Get the code from your leader and join your local squad.",
    art: (
      <div className="w-full space-y-4">
        <SaffRow members={SQUAD} capacity={5} />
        <p className="text-center text-base font-semibold text-foreground">Squad&apos;s 4/5 going, you coming?</p>
      </div>
    ),
  },
  {
    kicker: "Step 2",
    title: "Pray together at the masjid",
    arabic: "jama'ah",
    body: "Tap \u201cI'm going\u201d, walk together, then scan the code to check in.",
    art: (
      <div className="flex flex-col items-center gap-4">
        <MockQr />
        <PointsPill points={15} variant="delta" label="Fajr in jama'ah" />
      </div>
    ),
  },
  {
    kicker: "Step 3",
    title: "Earn Eid rewards",
    body: "Keep your lantern lit. Supporters give Eidi, iftar and suhoor.",
    art: (
      <div className="flex w-full flex-col items-center gap-4">
        <div className="flex items-end justify-center gap-6">
          <LanternStreak streak={12} size={76} />
          <CrescentProgress day={12} size={92} />
        </div>
        <RewardChest count={3} className="w-full" />
      </div>
    ),
  },
];

const SWIPE = 60;

export function Onboarding() {
  const [[index, dir], setPage] = useState<[number, number]>([0, 0]);
  const go = (to: number) => {
    if (to < 0 || to >= CARDS.length || to === index) return;
    setPage([to, to > index ? 1 : -1]);
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -SWIPE || info.velocity.x < -400) go(index + 1);
    else if (info.offset.x > SWIPE || info.velocity.x > 400) go(index - 1);
  };
  const card = CARDS[index];
  const last = index === CARDS.length - 1;

  return (
    <div className="flex min-h-[calc(100svh-48px)] flex-col">
      <header className="flex items-center justify-between pt-1 text-sky-ink">
        <span className="flex items-center gap-2">
          <span lang="ar" data-logo className="font-arabic text-4xl leading-none font-bold text-sky-accent">
            صف
          </span>
          <span className="font-heading text-xl font-extrabold">Saff</span>
        </span>
        <Link
          href="/login"
          className="inline-flex min-h-12 items-center rounded-full px-4 text-base font-semibold text-sky-ink underline-offset-4 hover:underline"
        >
          Log in
        </Link>
      </header>

      <section
        aria-roledescription="carousel"
        aria-label="What Saff does"
        className="relative mt-5"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(index + 1);
          if (e.key === "ArrowLeft") go(index - 1);
        }}
      >
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.article
            key={index}
            custom={dir}
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${CARDS.length}: ${card.title}`}
            variants={{
              enter: (d: number) => ({ x: d >= 0 ? 80 : -80, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: d >= 0 ? -80 : 80, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 340, damping: 34 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.5}
            onDragEnd={onDragEnd}
            className="glass flex touch-pan-y flex-col gap-5 rounded-[32px] p-5 select-none"
          >
            <div className="grid min-h-[236px] place-items-center rounded-3xl bg-background/40 px-3 py-5">{card.art}</div>
            <div className="space-y-2 px-1 pb-1">
              <p data-small-label className="text-xs font-bold tracking-[0.14em] text-emerald uppercase">
                {card.kicker} of {CARDS.length}
              </p>
              <h1 className="font-heading text-[26px] leading-tight font-extrabold text-balance">
                {card.title}
                {card.arabic && (
                  <span data-small-label className="ml-2 align-middle font-sans text-sm font-semibold text-muted-foreground">
                    ({card.arabic})
                  </span>
                )}
              </h1>
              <p className="text-base leading-relaxed text-muted-foreground">{card.body}</p>
            </div>
          </motion.article>
        </AnimatePresence>
      </section>

      <div className="mt-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          aria-label="Previous card"
          className="glass grid size-12 place-items-center rounded-full transition-opacity disabled:opacity-0"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <div className="flex items-center gap-1" role="group" aria-label="Choose a card">
          {CARDS.map((c, i) => (
            <button
              key={c.title}
              type="button"
              onClick={() => go(i)}
              aria-label={`Card ${i + 1}: ${c.title}`}
              aria-current={i === index ? "step" : undefined}
              className="grid size-12 place-items-center"
            >
              <span
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  i === index ? "w-6 bg-emerald" : "w-2 bg-muted-foreground/50",
                )}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(index + 1)}
          disabled={last}
          aria-label="Next card"
          className="glass grid size-12 place-items-center rounded-full transition-opacity disabled:opacity-0"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      <div className="mt-auto space-y-2.5 pt-6">
        <Link
          href="/signup"
          className="group flex h-13 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-deep text-base font-bold text-midnight shadow-[0_12px_32px_-12px_rgb(16_185_129/0.9)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98]"
        >
          Get started
          <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
        <Link
          href="/login#demo"
          className="glass flex h-13 w-full items-center justify-center rounded-full text-base font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
        >
          Try the demo
        </Link>
      </div>
    </div>
  );
}
