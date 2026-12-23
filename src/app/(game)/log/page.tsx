import Link from "next/link";
import { EntryResult } from "@/components/entry-result";
import { EntryCards } from "@/components/entry-cards";
import { EntryForm, EntryPopups } from "@/components/entry-form";
import { ParamPopup, PopupLink } from "@/components/popup";
import { Scroll } from "@/components/scroll";
import { PlayOnMount } from "@/components/sound";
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
import { money, monthLabel, parseMonth, shiftMonth, today } from "@/lib/format";
import { payMonth, summarizeMonth } from "@/lib/game";
import { billsFor, dueLabel, leftAfterBills, openingTotal } from "@/lib/money";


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
  const thisMonth = today().startsWith(month);

  const editing = transactions.find((t) => t.id === params.edit);
  const savedCategory = categories.find((c) => c.id === params.cat);
  const savedAmount = Number(params.saved);
  const savedEntry = transactions.find((t) => t.id === params.id);

  const kindOf = new Map(categories.map((c) => [c.id, c.kind]));
  const noteHints = hints.flatMap((h) => (kindOf.has(h.category_id) ? [{ ...h, kind: kindOf.get(h.category_id)! }] : []));

  // What the entry form needs, for a new entry and for one being changed (entry-form.tsx).
  const formData = { categories, accounts, noteHints, recent, month, thisMonth };

  // The month's bills, soonest first, with what is still to pay.
  const statuses = billsFor(month, bills, payments, today());
  const lastStatuses = billsFor(shiftMonth(month, -1), bills, lastPayments, today());
  const lastPaid = (id: string) => lastStatuses.find((s) => s.bill.id === id)?.paid ?? 0;
  const afterBills = leftAfterBills(summary.remaining, statuses, kindOf);
  const owed = summary.remaining - afterBills;
  // What still needs doing comes first; what is settled sinks to the foot of the list.
  const listed = [...statuses.filter((s) => s.state !== "paid"), ...statuses.filter((s) => s.state === "paid")];
  const unpriced = statuses.filter((s) => s.state !== "paid" && s.bill.kind !== "income" && s.bill.amount == null).length;

  // What has gone in today, as a reminder while you log.
  const todays = transactions.filter((t) => t.occurred_on === today());
  const spentToday = todays.filter((t) => t.category.kind === "expense").reduce((sum, t) => sum + t.amount, 0);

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
        <div className="shop-main">
          {/* Re-keyed after every save, so the amount clears and takes the cursor again. */}
          <EntryForm key={params.t ?? "new"} start={{ kind: params.kind, cat: params.cat, acct: params.acct, dir: params.dir }} {...formData} />

          {/* What has gone in today, so you can see at a glance whether something is already logged. */}
          <Panel title="Today" className="shop-today" aside={<span>{money(spentToday)} spent</span>}>
          {todays.length === 0 ? (
            <p className="text-muted">Nothing logged yet.</p>
          ) : (
            <Scroll className="scroll-list" label="Today's entries">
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
</Scroll>
          )}
          </Panel>
        </div>

        <div className="shop-side">
          {/* The month in four lines, each following from the one above. */}
          <Panel title={thisMonth ? "This month" : monthLabel(month)} className="shop-status">
            <dl className="month-box">
              <dt>In your accounts</dt>
              <dd>{money(summary.balance)}</dd>
              <dt title="What is left of this month's pay after spending and saving">Left from pay</dt>
              <dd className={summary.remaining < 0 ? "text-red" : ""}>{money(summary.remaining)}</dd>
              <dt>Bills still to pay</dt>
              <dd>{owed > 0 ? `−${money(owed)}` : unpriced > 0 ? "?" : "None"}</dd>
              {unpriced > 0 && (
                <dt className="note">
                  {owed > 0 ? "Plus" : "There is"} {unpriced} with no set amount
                </dt>
              )}
              <dt className="sum">Free after bills</dt>
              <dd className={`sum ${afterBills < 0 ? "text-red" : ""}`}>{money(afterBills)}</dd>
            </dl>
          </Panel>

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
              <Scroll className="scroll-list" label="Bills this month">
<ul className="bills">
                {listed.map((s) => {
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
</Scroll>
            )}
          </Panel>
        </div>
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

      <EntryCards
        listed={query ? found : transactions}
        month={month}
        query={query}
        monthEntries={transactions.length}
        tossedCount={tossed.length}
        accounts={accounts.map(({ id, name }) => ({ id, name }))}
      />
    </>
  );
}
