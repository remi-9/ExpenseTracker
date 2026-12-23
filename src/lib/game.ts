// All game rules live here as pure functions over the month_totals rows.
// Nothing about the game is stored in the database, so rules can change freely.
import { shiftMonth } from "./format";
import type { BillStatus } from "./money";
import type { Category, Kind, MonthTotal } from "./types";

export type MonthSummary = {
  income: number;
  expense: number;
  saving: number;
  /** income − expense − saving: what the spreadsheet called "Remaining from Salary". */
  remaining: number;
  /**
   * Everything you hold: opening balances + all income − all expenses up to and
   * including this month. Savings and transfers only move money between accounts.
   */
  balance: number;
};

/** `opening` is the total of your accounts' opening balances (see openingTotal in money.ts). */
export function summarizeMonth(totals: MonthTotal[], month: string, opening = 0): MonthSummary {
  const key = `${month}-01`;
  const s = { income: 0, expense: 0, saving: 0, remaining: 0, balance: opening };
  const next = `${shiftMonth(month, 1)}-01`;
  for (const t of totals) {
    if (t.month === key) s[t.kind] += t.total;
    if (t.month <= key) {
      if (t.kind === "income") s.balance += t.total;
      if (t.kind === "expense") s.balance -= t.total;
    }
    // Pay brought forward from this month is already in hand, though it counts as next month's income.
    else if (t.month === next && t.early) s.balance += t.early;
  }
  s.remaining = s.income - s.expense - s.saving;
  return s;
}

// ---- Pay that lands early ---------------------------------------------------
// Pay often arrives in the last days of a month and is meant for the month after.

/** Income dated on or after this day of the month counts for the next month. */
export const LATE_PAY_DAY = 25;

/** The month (YYYY-MM) an income entry counts for, given the date it landed. */
export const payMonth = (date: string) =>
  Number(date.slice(8, 10)) >= LATE_PAY_DAY ? shiftMonth(date.slice(0, 7), 1) : date.slice(0, 7);

/**
 * Month totals with late income moved to the month it is meant for. The amount moves;
 * the entry still counts in the month it was logged, and `early` records what was
 * brought forward so that "everything you hold" can go by the day the money landed.
 */
export function withLatePay(
  totals: MonthTotal[],
  income: { occurred_on: string; category_id: string; amount: number }[],
): MonthTotal[] {
  const rows = totals.map((t) => ({ ...t }));
  const row = (month: string, category_id: string) => {
    let found = rows.find((t) => t.month === month && t.category_id === category_id);
    if (!found) rows.push((found = { month, category_id, kind: "income", total: 0, entries: 0 }));
    return found;
  };
  for (const e of income) {
    const landed = e.occurred_on.slice(0, 7);
    const counts = payMonth(e.occurred_on);
    if (counts === landed) continue;
    row(`${landed}-01`, e.category_id).total -= e.amount;
    const to = row(`${counts}-01`, e.category_id);
    to.total += e.amount;
    to.early = (to.early ?? 0) + e.amount;
  }
  return rows;
}

/** Hi-score: the finished month (before `current`) that ended with the most left over. */
export function bestMonth(totals: MonthTotal[], current: string): { month: string; left: number } | null {
  const best = months(totals)
    .filter((m) => m.month < current)
    .map((m) => ({ month: m.month, left: m.remaining }))
    .sort((a, b) => b.left - a.left)[0];
  return best ?? null;
}

// ---- XP and levels ---------------------------------------------------------

export const XP_PER_ENTRY = 10; // logging anything
export const PESOS_PER_SAVING_XP = 100; // 1 XP per ₱100 saved

const RANKS = ["Rookie Trainer", "Bug Catcher", "Ace Trainer", "Gym Leader", "Elite Four", "Champion"];

/** Total XP needed to reach a level: 0, 100, 300, 600, 1000… */
const xpForLevel = (level: number) => 50 * level * (level - 1);

export type Player = {
  xp: number;
  level: number;
  rank: string;
  xpIntoLevel: number;
  xpForNext: number;
  entries: number;
  saved: number;
};

export function getPlayer(totals: MonthTotal[]): Player {
  let entries = 0;
  let saved = 0;
  for (const t of totals) {
    entries += t.entries;
    if (t.kind === "saving") saved += t.total;
  }
  // Money taken back out is no longer saved, so its XP goes too; never below none.
  return playerAt(entries * XP_PER_ENTRY + Math.floor(Math.max(0, saved) / PESOS_PER_SAVING_XP), entries, saved);
}

function playerAt(xp: number, entries: number, saved: number): Player {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return {
    xp,
    level,
    rank: RANKS[Math.min(level - 1, RANKS.length - 1)],
    xpIntoLevel: xp - xpForLevel(level),
    xpForNext: xpForLevel(level + 1) - xpForLevel(level),
    entries,
    saved,
  };
}

/** XP one entry is worth. Taking savings out earns the XP for logging and gives back the XP for saving it. */
export const xpFor = (kind: Kind, amount: number, takenOut = false) =>
  XP_PER_ENTRY + (kind === "saving" ? Math.floor(amount / PESOS_PER_SAVING_XP) * (takenOut ? -1 : 1) : 0);

/** The same player with XP added (or removed, to see where they stood before an entry). */
export const withXp = (p: Player, delta: number) => playerAt(Math.max(0, p.xp + delta), p.entries, p.saved);

/** A month summary with one entry added (negative amount removes it). */
export function withEntry(s: MonthSummary, kind: Kind, amount: number): MonthSummary {
  const next = { ...s, [kind]: s[kind] + amount };
  next.remaining = next.income - next.expense - next.saving;
  if (kind === "income") next.balance += amount;
  if (kind === "expense") next.balance -= amount;
  return next;
}

// ---- Quests ------------------------------------------------------------------
// Any category with a monthly target is a quest: a savings goal to reach,
// or a spending budget to stay under.

export type Quest = { category: Category; done: number; target: number; saving: boolean; complete: boolean };

export function getQuests(categories: Category[], totals: MonthTotal[], month: string): Quest[] {
  const rows = totals.filter((t) => t.month === `${month}-01`);
  return categories
    .filter((c) => c.monthly_target != null && c.kind !== "income" && !c.archived_at)
    .map((category) => {
      const saving = category.kind === "saving";
      const total = rows.find((t) => t.category_id === category.id)?.total ?? 0;
      // A month with more taken out of savings than put in has made no progress, not less than none.
      const done = saving ? Math.max(0, total) : total;
      const target = category.monthly_target!;
      return { category, done, target, saving, complete: saving ? done >= target : done <= target };
    });
}

// ---- Monthly challenges --------------------------------------------------------
// Quests every month brings, beside the category ones: pay the bills on time, keep
// logging, and spend less than last month. They do not count towards a shiny month.

/** Days with at least one entry that finish the logging quest. */
export const LOG_DAYS = 15;

export type Challenge = {
  id: "bills" | "days" | "less";
  title: string;
  done: number;
  target: number;
  /** done and target are money (else counts). */
  money: boolean;
  /** Under the target is good (spending), rather than reaching it. */
  lowerIsBetter: boolean;
  complete: boolean;
  /** A word on how it stands, when the figures alone do not say it. */
  status?: string;
};

export function getChallenges({
  bills,
  loggedDays,
  spent,
  lastSpent,
  finished,
}: {
  /** The month's bills and whether each was paid on time (billsFor in money.ts). */
  bills: BillStatus[];
  /** Different days with an entry this month. */
  loggedDays: number;
  /** Spending this month and the month before. */
  spent: number;
  lastSpent: number;
  /** The month is over, so "on track" can become "complete". */
  finished: boolean;
}): Challenge[] {
  const challenges: Challenge[] = [];
  if (bills.length > 0) {
    const onTime = bills.filter((b) => b.state === "paid" && b.onTime).length;
    challenges.push({
      id: "bills",
      title: "Pay every bill on time",
      done: onTime,
      target: bills.length,
      money: false,
      lowerIsBetter: false,
      complete: onTime === bills.length,
    });
  }
  challenges.push({
    id: "days",
    title: `Log on ${LOG_DAYS} different days`,
    done: Math.min(loggedDays, LOG_DAYS),
    target: LOG_DAYS,
    money: false,
    lowerIsBetter: false,
    complete: loggedDays >= LOG_DAYS,
  });
  if (lastSpent > 0) {
    const under = spent < lastSpent;
    challenges.push({
      id: "less",
      title: "Spend less than last month",
      done: spent,
      target: lastSpent,
      money: true,
      lowerIsBetter: true,
      complete: finished && under,
      status: !under ? "Over" : finished ? "Complete!" : "On track",
    });
  }
  return challenges;
}

/** The partner turns shiny for a month once income is logged and every quest is complete. */
export const isShiny = (quests: Quest[], s: MonthSummary) =>
  s.income > 0 && quests.length > 0 && quests.every((q) => q.complete);

// ---- Badges ----------------------------------------------------------------
// Gym badges from the first three regions, eight each. Add one by adding an
// entry; `earned` is given everything it might need. Kanto is the opening
// stretch, Johto asks for steady habits, and Hoenn for staying power.

export type BadgeInput = {
  player: Player;
  totals: MonthTotal[];
  categories: Category[];
  /** How many Pokémon have been caught. */
  caught: number;
};

export const REGIONS = ["Kanto", "Johto", "Hoenn"] as const;

export type Badge = {
  id: string;
  region: (typeof REGIONS)[number];
  /** Which badge sprite to show (PokeAPI numbers them 1–24 across the three regions). */
  sprite: number;
  name: string;
  how: string;
  /** How far along it is: what is done, and what it takes. */
  progress: (input: BadgeInput) => [done: number, target: number];
  earned: (input: BadgeInput) => boolean;
};

/** Every month with entries, oldest first, with its summary. Pay brought forward into a month is not an entry in it. */
function months(totals: MonthTotal[]) {
  const keys = [...new Set(totals.filter((t) => t.entries > 0).map((t) => t.month.slice(0, 7)))].sort();
  return keys.map((m) => ({ month: m, ...summarizeMonth(totals, m) }));
}

/** The longest run of consecutive months that pass `test`. */
function longestRun(totals: MonthTotal[], test: (m: MonthSummary) => boolean) {
  let run = 0;
  let best = 0;
  for (const m of months(totals)) {
    run = test(m) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

const inTheGreen = (m: MonthSummary) => m.income > 0 && m.remaining > 0;

/** Months in which a saving category reached its target. */
const goalMonths = ({ totals, categories }: BadgeInput) =>
  new Set(
    totals
      .filter((t) => {
        const target = categories.find((c) => c.id === t.category_id)?.monthly_target;
        return t.kind === "saving" && target != null && t.total >= target;
      })
      .map((t) => t.month),
  ).size;

/** The most spending categories used in any one month. */
const widestMonth = ({ totals }: BadgeInput) => {
  const perMonth = new Map<string, number>();
  for (const t of totals) if (t.kind === "expense") perMonth.set(t.month, (perMonth.get(t.month) ?? 0) + 1);
  return Math.max(0, ...perMonth.values());
};

const badge = (id: string, region: Badge["region"], sprite: number, name: string, how: string, progress: Badge["progress"]): Badge => ({
  id,
  region,
  sprite,
  name: `${name} Badge`,
  how,
  progress,
  earned: (input) => {
    const [done, target] = progress(input);
    return done >= target;
  },
});
/** A badge that is simply earned or not. */
const once = (test: (input: BadgeInput) => boolean): Badge["progress"] => (input) => [test(input) ? 1 : 0, 1];
const green = ({ totals }: BadgeInput) => longestRun(totals, inTheGreen);

export const BADGES: Badge[] = [
  // Kanto
  badge("boulder", "Kanto", 1, "Boulder", "Log your first entry", ({ player }) => [player.entries, 1]),
  badge("cascade", "Kanto", 2, "Cascade", "Set money aside in any month", once(({ player }) => player.saved > 0)),
  badge("thunder", "Kanto", 3, "Thunder", "Log 25 entries", ({ player }) => [player.entries, 25]),
  badge("rainbow", "Kanto", 4, "Rainbow", "End a month with money left over", (input) => [green(input), 1]),
  badge("soul", "Kanto", 5, "Soul", "Hit a savings goal in a month", (input) => [goalMonths(input), 1]),
  badge("marsh", "Kanto", 6, "Marsh", "Log 100 entries", ({ player }) => [player.entries, 100]),
  badge("volcano", "Kanto", 7, "Volcano", "Three months in a row with money left over", (input) => [green(input), 3]),
  badge("earth", "Kanto", 8, "Earth", "Reach level 10", ({ player }) => [player.level, 10]),
  // Johto
  badge("zephyr", "Johto", 9, "Zephyr", "Log 50 entries", ({ player }) => [player.entries, 50]),
  badge("hive", "Johto", 10, "Hive", "Catch your first Pokémon", ({ caught }) => [caught, 1]),
  badge("plain", "Johto", 11, "Plain", "Save ₱10,000 in total", ({ player }) => [player.saved, 10000]),
  badge("fog", "Johto", 12, "Fog", "Use five spending categories in one month", (input) => [widestMonth(input), 5]),
  badge("storm", "Johto", 13, "Storm", "Spend under 80% of a month's income", once(({ totals }) => months(totals).some((m) => m.income > 0 && m.expense < m.income * 0.8))),
  badge("mineral", "Johto", 14, "Mineral", "Log entries in three different months", ({ totals }) => [months(totals).length, 3]),
  badge("glacier", "Johto", 15, "Glacier", "Save a fifth of a month's income", once(({ totals }) => months(totals).some((m) => m.income > 0 && m.saving >= m.income * 0.2))),
  badge("rising", "Johto", 16, "Rising", "Reach level 5", ({ player }) => [player.level, 5]),
  // Hoenn
  badge("stone", "Hoenn", 17, "Stone", "Save ₱50,000 in total", ({ player }) => [player.saved, 50000]),
  badge("knuckle", "Hoenn", 18, "Knuckle", "Six months in a row with money left over", (input) => [green(input), 6]),
  badge("dynamo", "Hoenn", 19, "Dynamo", "Log 250 entries", ({ player }) => [player.entries, 250]),
  badge("heat", "Hoenn", 20, "Heat", "Catch 10 Pokémon", ({ caught }) => [caught, 10]),
  badge("balance", "Hoenn", 21, "Balance", "Hit a savings goal in three months", (input) => [goalMonths(input), 3]),
  badge("feather", "Hoenn", 22, "Feather", "Log entries in twelve different months", ({ totals }) => [months(totals).length, 12]),
  badge("mind", "Hoenn", 23, "Mind", "Catch 50 Pokémon", ({ caught }) => [caught, 50]),
  badge("rain", "Hoenn", 24, "Rain", "Reach level 20", ({ player }) => [player.level, 20]),
];

/** The badges not yet earned that are nearest to it, nearest first. */
export function nextBadges(input: BadgeInput, count: number) {
  return BADGES.map((b) => {
    const [done, target] = b.progress(input);
    return { badge: b, done, target, ratio: Math.min(1, done / target) };
  })
    .filter((b) => b.ratio < 1)
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, count);
}

// ---- Trainer card stars ------------------------------------------------------
// As in the games, the card earns a star for each big milestone, in any order,
// and changes colour with every one.

export type StarInput = { badges: number; caught: number; months: number; clears: number };
export const STARS: { id: string; how: string; has: (input: StarInput) => boolean }[] = [
  { id: "region", how: "Earn eight badges", has: (i) => i.badges >= 8 },
  { id: "dex", how: "Catch 25 Pokémon", has: (i) => i.caught >= 25 },
  { id: "year", how: "Log entries in twelve different months", has: (i) => i.months >= 12 },
  { id: "champion", how: "Beat the expedition's champion", has: (i) => i.clears >= 1 },
  { id: "master", how: "Earn every badge", has: (i) => i.badges >= BADGES.length },
];
export const starsFor = (input: StarInput) => STARS.map((s) => ({ ...s, earned: s.has(input) }));
/** How many months have entries. */
export const monthsLogged = (totals: MonthTotal[]) => months(totals).length;

/**
 * Days in a row with an entry, ending today. A day not logged yet does not break it:
 * the streak then ends yesterday, and today is still to do.
 */
export function dayStreak(days: Set<string>, today: string): { days: number; todayDone: boolean } {
  const back = (date: string) => {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  };
  const todayDone = days.has(today);
  let count = 0;
  for (let at = todayDone ? today : back(today); days.has(at); at = back(at)) count += 1;
  return { days: count, todayDone };
}

// ---- Narration -------------------------------------------------------------

/** Share of this month's income still unspent, 0–1. Drives the wallet HP bar. */
export function walletHp(s: MonthSummary): number {
  if (s.income <= 0) return 0;
  return Math.max(0, Math.min(1, s.remaining / s.income));
}
