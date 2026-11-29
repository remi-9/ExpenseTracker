// Home's account view: one account at a time (or all of them), with what it holds,
// what was spent and set aside from it this month, and two small graphs. The tabs
// above it, and which account shows, are in account-view.tsx.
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
  /** What it holds at the end of the last day shown (the balance), and how that splits into free and saved. */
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
  const last = days[days.length - 1];
  // The month in four figures. Moving money between accounts only counts for one account.
  const month: { label: string; value: number }[] = [
    { label: "Came in", value: figures.cameIn },
    { label: "Spent", value: figures.spent },
    { label: "Saved", value: figures.saved },
  ];
  if (!all && (figures.movedIn > 0 || figures.movedOut > 0)) {
    const moved = figures.movedIn - figures.movedOut;
    month.push({ label: moved < 0 ? "Moved out" : "Moved in", value: Math.abs(moved) });
  }

  return (
      <div className="glance-body">
        {/* What it holds, and how that splits into free and saved. */}
        <section className="glance-balance" aria-label="Balance">
          <p className="glance-label">Balance</p>
          <p className={`glance-big ${split.holds < 0 ? "text-red" : ""}`}>{money(split.holds)}</p>
          <SplitBar split={split} savings={savings} />
        </section>

        {/* The month so far. */}
        <section className="glance-month" aria-label="This month">
          <h3 className="glance-label">This month</h3>
          <dl style={{ "--n": month.length } as React.CSSProperties}>
            {month.map((m) => (
              <div key={m.label}>
                <dt>{m.label}</dt>
                <dd>{money(m.value)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="glance-graphs">
          <figure>
            <h3 className="glance-label">Day by day</h3>
            {last ? (
              <>
                <DayLine opening={opening} days={days} span={span} label="Balance at the end of each day of the month" />
                <figcaption className="flex justify-between gap-2 text-muted">
                  <span>Start {money(opening)}</span>
                  <span>
                    {dayLabel(last.date)} {money(last.balance)}
                  </span>
                </figcaption>
              </>
            ) : (
              <p className="text-muted">This month has not begun.</p>
            )}
          </figure>
          <div>
            <h3 className="glance-label">Where it went</h3>
            {went.length > 0 ? (
              <SpendBars rows={went.slice(0, WENT).map((w) => ({ ...w, icon: <CategoryIcon icon={w.icon} size={24} /> }))} />
            ) : (
              <p className="text-muted">Nothing spent{all ? "" : " from here"} this month.</p>
            )}
          </div>
        </div>
      </div>
  );
}
