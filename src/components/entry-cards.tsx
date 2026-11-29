"use client";

// The month's entries on Log as cards, one kind at a time if asked, a page at a time.
// Every entry of the month (or of a search) arrives with the page, so the kind filter
// and the page buttons work here in the browser, with no trip to the server: the
// address keeps the choice (?show=, ?p=) so it survives a reload.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { dayLabel, dayLong, money } from "@/lib/format";
import type { Kind, Transaction } from "@/lib/types";
import { PopupLink } from "./popup";
import { CategoryIcon, Panel } from "./ui";

/** Entry cards per page: three rows of four on a wide screen. */
const PAGE_SIZE = 12;
const FILTERS: { kind?: Kind; label: string }[] = [
  { label: "All" },
  { kind: "expense", label: "Spent" },
  { kind: "income", label: "Earned" },
  { kind: "saving", label: "Saved" },
];

export function EntryCards({
  listed,
  month,
  query,
  monthEntries,
  tossedCount,
  accounts,
}: {
  /** The month's entries, or what a search found across every month, newest first. */
  listed: Transaction[];
  month: string;
  /** What was searched for, if anything. */
  query: string;
  /** How many entries the month has, to tell an empty month from an empty filter. */
  monthEntries: number;
  tossedCount: number;
  accounts: { id: string; name: string }[];
}) {
  const params = useSearchParams();
  const show = FILTERS.find((f) => f.kind === params.get("show"))?.kind;
  const shown = show ? listed.filter((t) => t.category.kind === show) : listed;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(params.get("p")) || 1));
  const cards = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  // Pass null for "all kinds"; leave the kind out to keep the current filter.
  const entriesHref = (p: number, kind: Kind | null | undefined = show) =>
    `/log?m=${month}${query ? `&q=${encodeURIComponent(query)}` : ""}${kind ? `&show=${kind}` : ""}${p > 1 ? `&p=${p}` : ""}`;
  const accountName = (id: string | null) => accounts.find((a) => a.id === id)?.name;

  return (
  <Panel
    title={query ? `Entries matching “${query}”` : "Entries"}
    aside={
      shown.length > 0 ? (
        <span>
          {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, shown.length)} of {shown.length}
        </span>
      ) : undefined
    }
  >
    <div className="mb-3 flex flex-wrap items-center justify-between gap-y-2">
      <nav className="flex flex-wrap" aria-label="Show">
        {FILTERS.map((f) => (
          <InPlace
            key={f.label}
            href={entriesHref(1, f.kind ?? null)}
            className={`chip ${f.kind === show ? "chip-on" : ""}`}
            current={f.kind === show}
            sfx="chip"
          >
            {f.label}
          </InPlace>
        ))}
      </nav>
      {tossedCount > 0 && (
        <PopupLink href={`/log?m=${month}&tossed=1`} className="chip">
          Tossed ({tossedCount})
        </PopupLink>
      )}
      {/* Searches every month, by note or category name. */}
      <form action="/log" className="flex items-center" role="search">
        <input type="hidden" name="m" value={month} />
        <input name="q" type="search" defaultValue={query} placeholder="Search" aria-label="Search entries" className="field search" />
        <button className="btn">Find</button>
        {query && (
          <Link href={`/log?m=${month}`} scroll={false} className="btn" data-sfx="page">
            Clear
          </Link>
        )}
      </form>
    </div>

    {cards.length === 0 ? (
      <p className="text-muted">
        {query
          ? "Nothing matches. The search looks at notes and category names."
          : monthEntries === 0
            ? "No entries this month. Use the counter above to add the first one."
            : "Nothing of this kind this month."}
      </p>
    ) : (
      <ul className="cards">
        {cards.map((t) => (
          <li key={t.id}>
            {/* An entry of the month shown opens in place; one found in another month goes there first. */}
            <EntryCard entry={t} here={t.occurred_on.startsWith(month) ? `${entriesHref(page)}&edit=${t.id}` : undefined}>
              <span className="card-date">
                {dayLabel(t.occurred_on)}
                {query && ` ${t.occurred_on.slice(0, 4)}`}
              </span>
              {accounts.length > 1 && <span className="card-account">{accountName(t.account_id)}</span>}
              <CategoryIcon icon={t.category.icon} size={48} />
              <span className="card-amount">
                {t.category.kind === "income" || t.taken_out ? "+" : "−"}
                {money(t.amount)}
              </span>
              <span className="card-name">
                {t.category.name}
                {t.taken_out && " (taken out)"}
              </span>
              <span className="card-note">{t.note ?? " "}</span>
            </EntryCard>
          </li>
        ))}
      </ul>
    )}

    {pages > 1 && (
      <nav className="mt-3 flex items-center justify-center gap-2" aria-label="Pages">
        {page > 1 ? (
          <InPlace href={entriesHref(page - 1)} className="btn icon" label="Previous page" sfx="page">
            ◀
          </InPlace>
        ) : (
          <span className="btn icon invisible">◀</span>
        )}
        <span className="font-display text-[0.65rem]">
          Page {page} of {pages}
        </span>
        {page < pages ? (
          <InPlace href={entriesHref(page + 1)} className="btn icon" label="Next page" sfx="page">
            ▶
          </InPlace>
        ) : (
          <span className="btn icon invisible">▶</span>
        )}
      </nav>
    )}
  </Panel>
  );
}

/** A link that changes what is shown here by changing the address in place. It still works as a plain link. */
function InPlace({
  href,
  className,
  current,
  label,
  sfx,
  children,
}: {
  href: string;
  className: string;
  current?: boolean;
  label?: string;
  sfx: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      aria-current={current ? "true" : undefined}
      aria-label={label}
      data-sfx={sfx}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        window.history.replaceState(null, "", href);
      }}
    >
      {children}
    </a>
  );
}

/** An entry card: a link that opens the entry to change it. `here` is the address that opens it in place, keeping the filter and page. */
function EntryCard({ entry: t, here, children }: { entry: Transaction; here?: string; children: React.ReactNode }) {
  const href = here ?? `/log?m=${t.occurred_on.slice(0, 7)}&edit=${t.id}`;
  const label = `Edit ${t.note ?? t.category.name}, ${money(t.amount)}, ${dayLong(t.occurred_on)}`;
  return here ? (
    <PopupLink href={here} className="card" kind={t.category.kind} label={label}>
      {children}
    </PopupLink>
  ) : (
    <Link href={href} className="card" data-kind={t.category.kind} aria-label={label}>
      {children}
    </Link>
  );
}
