/* eslint-disable @next/next/no-img-element -- tiny remote pixel sprite */
import Link from "next/link";
import { EntryResult } from "@/components/entry-result";
import { EntryForm, EntryPopups } from "@/components/entry-form";
import { ParamPopup, PopupLink } from "@/components/popup";
import { PlayOnMount } from "@/components/sound";
import { Hearts } from "@/components/sprite";
import { SubmitButton } from "@/components/submit";
import { TossedList, TossedNotice } from "@/components/tossed";
import { CategoryIcon, Dialog, EntryAmount, EntryWhat, MonthPicker, Panel } from "@/components/ui";
import { payBill } from "@/lib/actions";
import {
  getAccounts,
  getBillPayments,
  getBills,
  getCategories,
  getMonthTotals,
  getNoteHints,
  getPartnerId,
  getPokemonNames,
  getRecentCategories,
  getTossed,
  getTransactions,
  searchTransactions,
} from "@/lib/data";
import { dayLabel, dayLong, money, parseMonth, shiftMonth, today } from "@/lib/format";
import { getPlayer, payMonth, summarizeMonth, walletHp } from "@/lib/game";
import { billsFor, dueLabel, leftAfterBills, openingTotal } from "@/lib/money";
import { partnerAt, sprite } from "@/lib/partners";
import type { Kind, Transaction } from "@/lib/types";

/** Entry cards per page: three rows of four on a wide screen. */
const PAGE_SIZE = 12;
const FILTERS: { kind?: Kind; label: string }[] = [
  { label: "All" },
  { kind: "expense", label: "Spent" },
  { kind: "income", label: "Earned" },
  { kind: "saving", label: "Saved" },
];

const DONE: Record<string, string> = {
  updated: "Entry updated.",
  restored: "Restored.",
};

export default async function LogPage({
  searchParams,
}: {
  searchParams: Promise<{
    m?: string;
    /** Kept from the last save, so the next entry starts where you left off. */
    kind?: string;
    /** "out" opens the savings form on Take out. */
    dir?: string;
    cat?: string;
    acct?: string;
    /** Set by a save: the amount and id of the entry, to play its result. */
    saved?: string;
    id?: string;
    t?: string;
    error?: string;
    edit?: string;
    del?: string;
    done?: string;
    /** Entries shown below: one kind only, which page of them, or a search across every month. */
    show?: string;
    p?: string;
    q?: string;
    /** After a toss: the id, so the message can offer Restore. */
    r?: string;
    /** Show what was tossed lately. */
    tossed?: string;
  }>;
}) {
  const params = await searchParams;
  const month = parseMonth(params.m);
  const query = (params.q ?? "").trim();
  const [categories, transactions, totals, partnerId, names, accounts, bills, payments, lastPayments, hints, found, recent, tossed] =
    await Promise.all([
      getCategories(),
      getTransactions(month),
      getMonthTotals(),
      getPartnerId(),
      getPokemonNames(),
      getAccounts(),
      getBills(),
      getBillPayments(month),
      getBillPayments(shiftMonth(month, -1)),
      getNoteHints(),
      query ? searchTransactions(query) : Promise.resolve([]),
      getRecentCategories(),
      getTossed(),
    ]);
  const summary = summarizeMonth(totals, month, openingTotal(accounts));
  const partner = partnerAt(partnerId, getPlayer(totals).level, names);
  const thisMonth = today().startsWith(month);

  const editing = transactions.find((t) => t.id === params.edit);
  const savedCategory = categories.find((c) => c.id === params.cat);
  const savedAmount = Number(params.saved);
  const savedEntry = transactions.find((t) => t.id === params.id);

  const kindOf = new Map(categories.map((c) => [c.id, c.kind]));
  const noteHints = hints.flatMap((h) => (kindOf.has(h.category_id) ? [{ ...h, kind: kindOf.get(h.category_id)! }] : []));

  // What the entry form needs, for a new entry and for one being changed (entry-form.tsx).
  const formData = { categories, accounts, noteHints, recent, month, thisMonth };

  const accountName = (id: string | null) => accounts.find((a) => a.id === id)?.name;

  // The month's bills, soonest first, with what is still to pay.
  const statuses = billsFor(month, bills, payments, today());
  const lastStatuses = billsFor(shiftMonth(month, -1), bills, lastPayments, today());
  const lastPaid = (id: string) => lastStatuses.find((s) => s.bill.id === id)?.paid ?? 0;
  const afterBills = leftAfterBills(summary.remaining, statuses, kindOf);

  // What has gone in today, as a reminder while you log.
  const todays = transactions.filter((t) => t.occurred_on === today());
  const spentToday = todays.filter((t) => t.category.kind === "expense").reduce((sum, t) => sum + t.amount, 0);

  // Entries as cards, newest first: the month's, or a search across every month.
  // Optionally one kind only, a page at a time.
  const show = FILTERS.find((f) => f.kind === params.show)?.kind;
  const listed = query ? found : transactions;
  const shown = show ? listed.filter((t) => t.category.kind === show) : listed;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(params.p) || 1));
  const cards = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  // Pass null for "all kinds"; leave the kind out to keep the current filter.
  const entriesHref = (p: number, kind: Kind | null | undefined = show) =>
    `/log?m=${month}${query ? `&q=${encodeURIComponent(query)}` : ""}${kind ? `&show=${kind}` : ""}${p > 1 ? `&p=${p}` : ""}`;

  return (
    <>
      {params.error && <PlayOnMount sounds={["error"]} />}
      {/* An error from the edit form shows inside its pop-up. */}
      {params.error && !editing && <Dialog tone="error">{params.error}</Dialog>}
      {params.done && DONE[params.done] && <Dialog>{DONE[params.done]}</Dialog>}
      {params.done === "tossed" && params.r && <TossedNotice message="Entry tossed." id={params.r} back={`/log?m=${month}`} month={month} />}

      <ParamPopup param="tossed" title="Tossed lately" closeHref={`/log?m=${month}`}>
        <p className="mb-2 text-muted">Kept for 30 days. They count in no total until restored.</p>
        <TossedList rows={tossed} categories={categories} accounts={accounts} back={`/log?m=${month}&tossed=1`} />
      </ParamPopup>

      {/* Changing or tossing one of the month's entries: opened in the browser by ?edit= or ?del=. */}
      <EntryPopups
        entries={transactions}
        error={params.error && editing ? { message: params.error, entry: editing.id } : undefined}
        {...formData}
      />

      {/* The counter. Wide screens: status and the bills on the left, the entry
          on the right (placed by grid areas in globals.css). Phones: the order written here. */}
      <div className="shop">
        <div className="window shop-status">
          {partner && <img src={sprite.pokemon(partner.dex)} alt="" className="pixel sprite-card shrink-0" />}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <dl className="money-box">
              <dt>Money</dt>
              <dd>{money(summary.balance)}</dd>
              <dt title="Left from this month's income">Left</dt>
              <dd>{money(summary.remaining)}</dd>
              {afterBills !== summary.remaining && (
                <>
                  <dt title="Left once the bills still to pay this month are set aside">After bills</dt>
                  <dd className={afterBills < 0 ? "text-red" : ""}>{money(afterBills)}</dd>
                </>
              )}
            </dl>
            <Hearts ratio={walletHp(summary)} size={16} />
          </div>
        </div>

        {/* Re-keyed after every save, so the amount clears and takes the cursor again. */}
        <EntryForm key={params.t ?? "new"} start={{ kind: params.kind, cat: params.cat, acct: params.acct, dir: params.dir }} {...formData} />

        <Panel
          title="Bills"
          className="shop-monthly"
          aside={
            statuses.length > 0 ? (
              <span>
                {statuses.filter((s) => s.state === "paid").length} of {statuses.length}
              </span>
            ) : (
              <Link href="/bills" className="underline">
                Set up
              </Link>
            )
          }
        >
          {statuses.length === 0 ? (
            <p className="text-muted">
              Pay, rent and bills that come round on a schedule are listed here by due date, one tap to log each. Add
              them in{" "}
              <Link href="/bills" className="text-blue underline">
                Bill&apos;s PC
              </Link>
              .
            </p>
          ) : (
            <ul className="bills">
              {statuses.map((s) => {
                const c = categories.find((cat) => cat.id === s.bill.category_id);
                return (
                  <li key={s.bill.id} data-state={s.state}>
                    <span className="min-w-0 break-words">
                      <CategoryIcon icon={c?.icon ?? "poke-ball"} size={24} />
                      {s.bill.name}
                    </span>
                    <span className="bill-due">{dueLabel(s, today())}</span>
                    {s.state === "paid" ? (
                      <span className="bill-paid text-green">{money(s.paid)}</span>
                    ) : (
                      <form action={payBill}>
                        <input type="hidden" name="bill_id" value={s.bill.id} />
                        <input type="hidden" name="m" value={month} />
                        {/* Catching up on another month: the date starts on the due date and can be changed. */}
                        {!thisMonth && (
                          <input name="occurred_on" type="date" defaultValue={s.due} aria-label={`Date ${s.bill.name} was paid`} className="field" />
                        )}
                        <input
                          name="amount"
                          inputMode="decimal"
                          autoComplete="off"
                          required
                          defaultValue={s.bill.amount ?? (lastPaid(s.bill.id) || undefined)}
                          placeholder="Amount"
                          aria-label={`Amount for ${s.bill.name}`}
                          className="field"
                        />
                        <SubmitButton className="btn" pending="…" sfx="none">
                          {c?.kind === "income" ? "Log" : "Pay"}
                        </SubmitButton>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {/* What has gone in today, so you can see at a glance whether something is already logged. */}
          <section className="shop-today" aria-label="Today">
            <h3 className="day-head">
              <span>Today</span>
              <span>{money(spentToday)} spent</span>
            </h3>
            {todays.length === 0 ? (
              <p className="px-2 pt-1 text-muted">Nothing logged yet.</p>
            ) : (
              <ul className="entries by-day">
                {todays.map((t) => (
                  <li key={t.id}>
                    <PopupLink href={`/log?m=${month}&edit=${t.id}`} className="" label={`Edit ${t.note ?? t.category.name}`}>
                      <EntryWhat entry={t} />
                      <EntryAmount entry={t} />
                    </PopupLink>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </Panel>
      </div>

      {savedAmount > 0 && savedCategory && params.id && !editing && (
        <EntryResult
          key={params.t}
          kind={savedCategory.kind}
          amount={savedAmount}
          categoryName={savedCategory.name}
          month={month}
          totals={totals}
          opening={openingTotal(accounts)}
          partnerId={partnerId}
          names={names}
          entryId={params.id}
          countsFor={savedCategory.kind === "income" && savedEntry ? payMonth(savedEntry.occurred_on) : undefined}
          takenOut={!!savedEntry?.taken_out}
        />
      )}

      <MonthPicker month={month} path="/log" />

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
              <Link
                key={f.label}
                href={entriesHref(1, f.kind ?? null)}
                scroll={false}
                className={`chip ${f.kind === show ? "chip-on" : ""}`}
                aria-current={f.kind === show ? "true" : undefined}
                data-sfx="chip"
              >
                {f.label}
              </Link>
            ))}
          </nav>
          {tossed.length > 0 && (
            <PopupLink href={`/log?m=${month}&tossed=1`} className="chip">
              Tossed ({tossed.length})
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
              : transactions.length === 0
                ? "No entries this month. Use the counter above to add the first one."
                : "Nothing of this kind this month."}
          </p>
        ) : (
          <ul className="cards">
            {cards.map((t) => (
              <li key={t.id}>
                {/* An entry of the month shown opens in place; one found in another month goes there first. */}
                <EntryCard entry={t} here={t.occurred_on.startsWith(month)}>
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
              <Link href={entriesHref(page - 1)} scroll={false} className="btn icon" aria-label="Previous page" data-sfx="page">
                ◀
              </Link>
            ) : (
              <span className="btn icon invisible">◀</span>
            )}
            <span className="font-display text-[0.65rem]">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={entriesHref(page + 1)} scroll={false} className="btn icon" aria-label="Next page" data-sfx="page">
                ▶
              </Link>
            ) : (
              <span className="btn icon invisible">▶</span>
            )}
          </nav>
        )}
      </Panel>
    </>
  );
}

/** An entry card: a link that opens the entry to change it. */
function EntryCard({ entry: t, here, children }: { entry: Transaction; here: boolean; children: React.ReactNode }) {
  const href = `/log?m=${t.occurred_on.slice(0, 7)}&edit=${t.id}`;
  const label = `Edit ${t.note ?? t.category.name}, ${money(t.amount)}, ${dayLong(t.occurred_on)}`;
  return here ? (
    <PopupLink href={href} className="card" kind={t.category.kind} label={label}>
      {children}
    </PopupLink>
  ) : (
    <Link href={href} className="card" data-kind={t.category.kind} aria-label={label}>
      {children}
    </Link>
  );
}
