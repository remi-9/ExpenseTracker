// One category over the months: its total, average and month by month, for Pokégear.
// Pure functions over the category's entries, like money.ts. Months go by the date an
// entry was logged, not by the month late pay counts for (payMonth in game.ts), so the
// figures here match the entries listed beside them.
import { shiftMonth } from "./format";
import type { Transaction } from "./types";

export type Range = "6m" | "year" | "all";
export const RANGES: { id: Range; label: string }[] = [
  { id: "6m", label: "6 months" },
  { id: "year", label: "This year" },
  { id: "all", label: "All time" },
];
export const parseRange = (value?: string): Range => (RANGES.some((r) => r.id === value) ? (value as Range) : "year");

/**
 * The months (YYYY-MM) a range covers, oldest first, ending at `current`. It never starts
 * before `first`, the month of the category's first entry, so months from before the
 * category was in use do not pull its average down.
 */
export function rangeMonths(range: Range, current: string, first: string | undefined): string[] {
  const asked = range === "6m" ? shiftMonth(current, -5) : range === "year" ? `${current.slice(0, 4)}-01` : (first ?? current);
  const start = [asked, first ?? current].sort().at(-1)!;
  const months: string[] = [];
  for (let m = start > current ? current : start; m <= current; m = shiftMonth(m, 1)) months.push(m);
  return months;
}

export type TrendMonth = { month: string; total: number; entries: number };
export type Trend = {
  rows: TrendMonth[];
  total: number;
  entries: number;
  /** The total spread over every month of the range. */
  average: number;
  /** Among months with entries. */
  highest: TrendMonth | null;
  lowest: TrendMonth | null;
};

/** What a category came to in each of `months`, and over all of them. Savings taken out subtract. */
export function categoryTrend(entries: Pick<Transaction, "occurred_on" | "amount" | "taken_out">[], months: string[]): Trend {
  const rows = months.map((month): TrendMonth => ({ month, total: 0, entries: 0 }));
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  for (const e of entries) {
    const row = byMonth.get(e.occurred_on.slice(0, 7));
    if (!row) continue;
    row.total += e.taken_out ? -e.amount : e.amount;
    row.entries += 1;
  }
  const total = rows.reduce((sum, r) => sum + r.total, 0);
  const used = rows.filter((r) => r.entries > 0);
  const pick = (better: (a: TrendMonth, b: TrendMonth) => boolean) => (used.length ? used.reduce((best, r) => (better(r, best) ? r : best)) : null);
  return {
    rows,
    total,
    entries: rows.reduce((sum, r) => sum + r.entries, 0),
    average: rows.length ? total / rows.length : 0,
    highest: pick((a, b) => a.total > b.total),
    lowest: pick((a, b) => a.total < b.total),
  };
}
