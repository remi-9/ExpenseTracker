// Home's account view: one account at a time (or all of them), with what it holds,
// what was spent and set aside from it this month, and two small graphs. The tabs
// above it, and which account shows, are in account-view.tsx.
import type { ReactNode } from "react";
import { dayLabel, money } from "@/lib/format";
import type { AccountMonth, Split } from "@/lib/money";
import { DayLine, SpendBars } from "./charts";
import { CategoryIcon, SplitBar } from "./ui";

/** How many categories "where it went" lists. */
const WENT = 3;

export function Glance({
  all,
  split,
  savings,
  opening,
  days,
  span,
  figures,
  went,
}: {
  /** Every account together, not one of them. */
  all: boolean;
  /** What it holds at the end of the last day shown, as saved money and money free to spend. */
  split: Split;
  /** A savings account: all of it is saved. */
  savings: boolean;
  /** What it held as the month began. */
  opening: number;
  days: { date: string; balance: number }[];
  /** Days in the month. */
  span: number;
  figures: AccountMonth;
  /** The month's spending by category, largest first, already named. */
  went: { id: string; name: string; icon: string; total: number }[];
}) {
  const moved = figures.movedIn - figures.movedOut;
  const moves: ReactNode[] = [`In ${money(figures.cameIn)}`];
  if (!all && (figures.movedIn > 0 || figures.movedOut > 0)) moves.push(`Moved ${moved < 0 ? "out" : "in"} ${money(Math.abs(moved))}`);
  const last = days[days.length - 1];

  return (
      <div className="glance-body">
        <div className="glance-top">
          <div>
            <p className="glance-label">{savings ? "Saved" : split.saved > 0 ? "Free to spend" : "Balance"}</p>
            <p className={`glance-big ${split.holds < 0 ? "text-red" : ""}`}>{money(savings ? split.saved : split.free)}</p>
          </div>
          <ul className="glance-figures">
            <li>
              <span className="legend text-muted" style={{ "--tone": "var(--c8)" } as React.CSSProperties}>
                Spent this month
              </span>
              <strong>{money(figures.spent)}</strong>
            </li>
            <li>
              <span className="legend text-muted" style={{ "--tone": "var(--c7)" } as React.CSSProperties}>
                Saved this month
              </span>
              <strong>{money(figures.saved)}</strong>
            </li>
          </ul>
        </div>

        <SplitBar split={split} savings={savings} />

        <div className="glance-graphs">
          {last ? (
            <figure>
              <DayLine opening={opening} days={days} span={span} label="Balance at the end of each day of the month" />
              <figcaption className="text-muted">
                <span className="flex justify-between gap-2">
                  <span>Start {money(opening)}</span>
                  <span>{dayLabel(last.date)}</span>
                </span>
                {moves.join(" · ")}
              </figcaption>
            </figure>
          ) : (
            <p className="text-muted">This month has not begun.</p>
          )}
          {went.length > 0 ? (
            <SpendBars rows={went.slice(0, WENT).map((w) => ({ ...w, icon: <CategoryIcon icon={w.icon} size={24} /> }))} />
          ) : (
            <p className="text-muted">Nothing spent{all ? "" : " from here"} this month.</p>
          )}
        </div>
      </div>
  );
}
