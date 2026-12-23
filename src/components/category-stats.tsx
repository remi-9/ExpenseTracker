// Pokégear narrowed to one category: what it came to over a range of months, how that
// moved month by month, and the entries behind it (trend.ts does the sums).
import type { CSSProperties } from "react";
import Link from "next/link";
import { getAccounts, getCategoryEntries } from "@/lib/data";
import { dayLabel, money, monthLabel, parseMonth } from "@/lib/format";
import { categoryTrend, rangeMonths, type Range } from "@/lib/trend";
import type { Category, Kind } from "@/lib/types";
import { Scroll } from "./scroll";
import { Panel } from "./ui";

const TONE: Record<Kind, string> = { income: "var(--chart-earned)", expense: "var(--chart-spent)", saving: "var(--c7)" };
const VERB: Record<Kind, string> = { income: "Earned", expense: "Spent", saving: "Saved" };
const shortMonth = (month: string) => monthLabel(month).slice(0, 3);
/** "Dec 15" this year, "Dec 15, 2025" for another. */
const dated = (date: string, thisYear: string) => (date.startsWith(thisYear) ? dayLabel(date) : `${dayLabel(date)}, ${date.slice(0, 4)}`);

export async function CategoryStats({ category, range }: { category: Category; range: Range }) {
  const [entries, accounts] = await Promise.all([getCategoryEntries(category.id), getAccounts()]);
  const current = parseMonth();
  const months = rangeMonths(range, current, entries.at(-1)?.occurred_on.slice(0, 7));
  const trend = categoryTrend(entries, months);
  const listed = entries.filter((e) => e.occurred_on.slice(0, 7) >= months[0]);
  const peak = Math.max(1, ...trend.rows.map((r) => r.total));
  const now = trend.rows.at(-1);
  const last = trend.rows.at(-2);
  const accountName = (id: string | null) => accounts.find((a) => a.id === id)?.name;
  const span = months.length === 1 ? monthLabel(months[0]) : `${shortMonth(months[0])} ${months[0].slice(0, 4)} to ${shortMonth(current)} ${current.slice(0, 4)}`;

  return (
    <>
      <section className="box hud" aria-label={`${category.name} in figures`}>
        <div>
          <span className="text-muted">{VERB[category.kind]}</span>
          <strong>{money(trend.total)}</strong>
          <span className="text-muted">{span}</span>
        </div>
        <div>
          <span className="text-muted">Average a month</span>
          <strong>{money(Math.round(trend.average))}</strong>
          <span className="text-muted">
            over {months.length} {months.length === 1 ? "month" : "months"}
          </span>
        </div>
        <div>
          <span className="text-muted">Entries</span>
          <strong>{trend.entries}</strong>
          <span className="text-muted">{trend.entries === 1 ? "time logged" : "times logged"}</span>
        </div>
      </section>

      <div className="stats-grid">
        <Panel title="Month by month" aside={<span>{money(trend.total)}</span>}>
          {trend.entries === 0 ? (
            <p className="text-muted">Nothing logged under {category.name} in this range.</p>
          ) : (
            <>
              {/* Many months scroll sideways, the newest in view first. */}
              <div className="chart-scroll">
                <div className="chart" role="img" aria-label={`${category.name} per month. The figures follow.`}>
                  {trend.rows.map((r) => (
                    <div key={r.month} className="chart-month">
                      <div className="chart-cols">
                        <span
                          title={`${monthLabel(r.month)}: ${money(r.total)}`}
                          style={{ "--h": (Math.max(0, r.total) / peak) * 100, "--tone": TONE[category.kind] } as CSSProperties}
                        />
                      </div>
                      <span className={r.month === current ? "font-display text-[0.6rem]" : "text-muted"}>
                        {shortMonth(r.month)}
                        {r.month.endsWith("-01") && r.month !== months[0] ? ` ${r.month.slice(2, 4)}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <dl className="month-box mt-3">
                <dt>Highest month</dt>
                <dd>{trend.highest ? `${money(trend.highest.total)} in ${shortMonth(trend.highest.month)} ${trend.highest.month.slice(0, 4)}` : "None"}</dd>
                <dt>Lowest month</dt>
                <dd>{trend.lowest ? `${money(trend.lowest.total)} in ${shortMonth(trend.lowest.month)} ${trend.lowest.month.slice(0, 4)}` : "None"}</dd>
                {last && (
                  <>
                    <dt>Last month</dt>
                    <dd>{money(last.total)}</dd>
                  </>
                )}
                {now && (
                  <>
                    <dt>This month so far</dt>
                    <dd>{money(now.total)}</dd>
                  </>
                )}
              </dl>
            </>
          )}
        </Panel>

        <Panel title="Entries" className="stats-entries" aside={<span>{listed.length}</span>}>
          {listed.length === 0 ? (
            <p className="text-muted">No entries in this range.</p>
          ) : (
            <Scroll className="scroll-list" label="Entries">
<ul className="entries">
              {listed.map((e) => (
                <li key={e.id}>
                  <span className="text-muted">{dated(e.occurred_on, current.slice(0, 4))}</span>
                  <Link href={`/log?m=${e.occurred_on.slice(0, 7)}&edit=${e.id}`} className="min-w-0 break-words hover:underline">
                    {e.note ?? category.name}
                    {accountName(e.account_id) && <span className="ml-2 text-muted">{accountName(e.account_id)}</span>}
                  </Link>
                  <span className="amount">
                    {e.taken_out ? "−" : ""}
                    {money(e.amount)}
                  </span>
                </li>
              ))}
            </ul>
</Scroll>
          )}
        </Panel>
      </div>
    </>
  );
}
