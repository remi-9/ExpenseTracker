import { describe, expect, test } from "bun:test";
import { categoryTrend, parseRange, rangeMonths } from "./trend";

const entry = (occurred_on: string, amount: number, taken_out = false) => ({ occurred_on, amount, taken_out });

describe("the months a range covers", () => {
  test("six months end at the current one", () => {
    expect(rangeMonths("6m", "2026-12", "2025-01")).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
  });

  test("this year runs from January", () => {
    expect(rangeMonths("year", "2026-03", "2025-01")).toEqual(["2026-01", "2026-02", "2026-03"]);
  });

  test("all time runs from the first entry", () => {
    expect(rangeMonths("all", "2027-01", "2026-11")).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  test("no range starts before the first entry, so empty months do not pull the average down", () => {
    expect(rangeMonths("6m", "2026-12", "2026-10")).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(rangeMonths("year", "2026-12", undefined)).toEqual(["2026-12"]);
  });

  test("an unknown range reads as this year", () => {
    expect(parseRange("all")).toBe("all");
    expect(parseRange("nonsense")).toBe("year");
    expect(parseRange(undefined)).toBe("year");
  });
});

describe("a category over the months", () => {
  const months = ["2026-10", "2026-11", "2026-12"];
  const trend = categoryTrend([entry("2026-10-15", 1000), entry("2026-10-31", 1000), entry("2026-12-15", 1500), entry("2026-09-30", 999)], months);

  test("totals each month by the date logged, leaving out what falls outside", () => {
    expect(trend.rows).toEqual([
      { month: "2026-10", total: 2000, entries: 2 },
      { month: "2026-11", total: 0, entries: 0 },
      { month: "2026-12", total: 1500, entries: 1 },
    ]);
  });

  test("adds up the range and averages it over its months", () => {
    expect(trend.total).toBe(3500);
    expect(trend.entries).toBe(3);
    expect(trend.average).toBeCloseTo(3500 / 3);
  });

  test("names the highest and lowest months that have entries", () => {
    expect(trend.highest).toEqual({ month: "2026-10", total: 2000, entries: 2 });
    expect(trend.lowest).toEqual({ month: "2026-12", total: 1500, entries: 1 });
  });

  test("savings taken out count against the month", () => {
    const saved = categoryTrend([entry("2026-12-01", 800), entry("2026-12-20", 300, true)], ["2026-12"]);
    expect(saved.total).toBe(500);
    expect(saved.entries).toBe(2);
  });

  test("nothing logged gives zeroes and no highest or lowest", () => {
    expect(categoryTrend([], months)).toMatchObject({ total: 0, entries: 0, average: 0, highest: null, lowest: null });
  });
});
