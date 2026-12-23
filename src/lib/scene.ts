// What the Home scene looks like: the sky by the hour, the weather by how the month is
// going, and the odds of a ball thrown from Home. Pure, so it can be tested.
import type { MonthSummary } from "./game";
import { walletHp } from "./game";

export type Sky = "dawn" | "day" | "dusk" | "night";
/** The sky at an hour of the day (0 to 23), in step with the music's morning, afternoon and night. */
export const skyAt = (hour: number): Sky => (hour < 5 || hour >= 19 ? "night" : hour < 7 ? "dawn" : hour >= 17 ? "dusk" : "day");

export type Weather = "clear" | "rain" | "storm";
/**
 * The weather over the scene: a storm once the month is over its pay, rain when a fifth
 * or less of it is left, clear otherwise. A month with no pay logged yet stays clear.
 */
export function weatherFor(s: MonthSummary): Weather {
  if (s.income <= 0) return "clear";
  if (s.remaining <= 0) return "storm";
  return walletHp(s) <= 0.2 ? "rain" : "clear";
}

/**
 * The chance that a ball thrown from Home holds. The wild Pokémon is at full health, so this
 * is well short of what weakening it in battle gives: quick, but it flees if the ball fails.
 */
export const QUICK_CATCH = 0.3;
