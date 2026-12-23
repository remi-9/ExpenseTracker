import { describe, expect, test } from "bun:test";
import { summarizeMonth } from "./game";
import { QUICK_CATCH, skyAt, weatherFor } from "./scene";
import type { Kind, MonthTotal } from "./types";

const total = (kind: Kind, amount: number): MonthTotal => ({ month: "2026-11-01", category_id: kind, kind, total: amount, entries: 1 });
const month = (income: number, expense: number) => summarizeMonth([total("income", income), total("expense", expense)], "2026-11");

describe("the sky over the scene", () => {
  test("follows the hour", () => {
    expect([0, 4, 5, 6, 7, 12, 16, 17, 18, 19, 23].map(skyAt)).toEqual(["night", "night", "dawn", "dawn", "day", "day", "day", "dusk", "dusk", "night", "night"]);
  });
});

describe("the weather over the scene", () => {
  test("is clear while plenty of the pay is left, and before any pay is logged", () => {
    expect(weatherFor(month(1000, 300))).toBe("clear");
    expect(weatherFor(month(0, 300))).toBe("clear");
  });

  test("rains when a fifth or less is left", () => {
    expect(weatherFor(month(1000, 800))).toBe("rain");
    expect(weatherFor(month(1000, 799))).toBe("clear");
  });

  test("storms once the month is over its pay", () => {
    expect(weatherFor(month(1000, 1000))).toBe("storm");
    expect(weatherFor(month(1000, 1400))).toBe("storm");
  });
});

describe("a ball thrown from Home", () => {
  test("holds less often than not, so the battle stays the surer way", () => {
    expect(QUICK_CATCH).toBeGreaterThan(0);
    expect(QUICK_CATCH).toBeLessThan(0.5);
  });
});
