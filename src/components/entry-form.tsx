"use client";

// The entry form on Log, and the pop-ups that change or toss an entry. The form is
// drawn here in the browser, so opening an entry to edit it needs nothing from the
// server: the month's entries arrive with the page, and the address says which one
// (?edit=<id>, ?del=<id>).
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { addTransaction, deleteTransaction, updateTransaction } from "@/lib/actions";
import { dayLong, money, today } from "@/lib/format";
import { startCategory } from "@/lib/picks";
import type { Account, Category, Kind, Transaction } from "@/lib/types";
import { CategoryPicker } from "./category-picker";
import { NoteField } from "./note-field";
import { ParamPopup, PopupCancel, PopupLink } from "./popup";
import { SubmitButton } from "./submit";
import { CategoryIcon } from "./ui";

const KINDS: { kind: Kind; label: string; ask: string; account: string }[] = [
  { kind: "expense", label: "I spent", ask: "On what?", account: "Paid from" },
  { kind: "income", label: "I earned", ask: "From what?", account: "Paid into" },
  { kind: "saving", label: "I saved", ask: "Into what?", account: "Taken from" },
];

export type EntryFormData = {
  categories: Category[];
  accounts: Account[];
  /** Notes used before, for the "What for" suggestions. */
  noteHints: { note: string; category_id: string; kind: Kind }[];
  /** Categories of the latest entries, newest first. */
  recent: string[];
  /** The month being looked at (YYYY-MM), and whether it is the current one. */
  month: string;
  thisMonth: boolean;
};

/**
 * The entry form: a new entry on the page, or an entry being changed, in a pop-up.
 * It opens on the kind, category and account you used last (`start`), or on the entry's own.
 */
export function EntryForm({
  editing,
  start = {},
  categories,
  accounts,
  noteHints,
  recent,
  month,
  thisMonth,
}: EntryFormData & {
  editing?: Transaction;
  start?: { kind?: string; cat?: string; acct?: string; dir?: string };
}) {
  // Categories keep the order they have in Setup, so each stays where your hand expects it.
  // An entry being edited keeps its own category even if that has since been archived.
  const choices = (kind: Kind, keep?: string) => categories.filter((c) => c.kind === kind && (!c.archived_at || c.id === keep));
  // "Toss this entry" swaps the edit pop-up for the toss question, keeping the filter and page shown.
  const address = useSearchParams();
  const tossQuery = new URLSearchParams(address);
  tossQuery.delete("edit");
  if (editing) tossQuery.set("del", editing.id);
  if (!tossQuery.has("m")) tossQuery.set("m", month);
  const tossHref = `/log?${tossQuery}`;
  const kind = editing?.category.kind ?? KINDS.find((k) => k.kind === start.kind)?.kind ?? "expense";
  const picked = editing?.category_id ?? start.cat;
  // Accounts still in use, plus the one an old entry being edited sits in.
  const usable = accounts.filter((a) => !a.archived_at || a.id === editing?.account_id || a.id === editing?.to_account_id);
  const takingOut = editing ? !!editing.taken_out : start.dir === "out";
  const pickedAccount = editing?.account_id ?? usable.find((a) => a.id === start.acct)?.id ?? usable[0]?.id;
  return (
    <form
      action={editing ? updateTransaction : addTransaction}
      className={editing ? "entry-form" : "window entry-form"}
      aria-label={editing ? "Edit entry" : "New entry"}
    >
      {editing && (
        <>
          <input type="hidden" name="id" value={editing.id} />
          <input type="hidden" name="m" value={month} />
          <input type="hidden" name="bill_id" value={editing.bill_id ?? ""} />
        </>
      )}

      <div className="flex flex-wrap" role="radiogroup" aria-label="Kind of entry">
        {KINDS.map((k) => (
          <label key={k.kind} className="chip">
            <input type="radio" name="kind" value={k.kind} defaultChecked={k.kind === kind} />
            {k.label}
          </label>
        ))}
      </div>

      <label className="flex flex-col gap-1">
        How much?
        <span className="flex">
          <span className="grid place-items-center bg-ink px-3 font-display text-xs text-panel">₱</span>
          <input
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            required
            autoFocus
            defaultValue={editing?.amount}
            placeholder="0"
            aria-describedby="amount-hint"
            className="field text-2xl"
          />
        </span>
        <small id="amount-hint" className="text-muted">
          Sums work too, like 1200+350.
        </small>
      </label>

      {/* One list per kind; the stylesheet shows the list for the kind that is checked. */}
      {KINDS.map((k) => {
        const list = choices(k.kind, editing?.category_id);
        const first = editing ? editing.category_id : startCategory(list, picked, recent);
        return (
          <fieldset key={k.kind} className="kind-cats" data-kind={k.kind}>
            {list.length === 0 ? (
              <p className="text-muted">
                Nothing in this pocket yet.{" "}
                <Link href={`/setup?s=bag&pocket=${k.kind}&new=1`} className="text-blue underline">
                  Add a category
                </Link>
                .
              </p>
            ) : (
              <CategoryPicker name={`category_${k.kind}`} choices={list} picked={first} label={k.ask} />
            )}
          </fieldset>
        );
      })}

      <label className="flex flex-col gap-1">
        What for?
        <NoteField hints={noteHints} defaultValue={editing?.note ?? ""} />
      </label>

      {usable.length > 0 && (
        <fieldset>
          {/* The question changes with the kind: paid from, paid into, taken from. */}
          <legend className="mb-1">
            {KINDS.map((k) => (
              <span key={k.kind} className="kind-cats" data-kind={k.kind}>
                {k.account}
              </span>
            ))}
          </legend>
          <div className="flex flex-wrap">
            {usable.map((a) => (
              <label key={a.id} className="chip">
                <input type="radio" name="account" value={a.id} defaultChecked={a.id === pickedAccount} />
                <CategoryIcon icon={a.icon} size={24} />
                {a.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {/* Savings go in or come back out. Taking out frees the money in the account it is saved in. */}
      <fieldset className="kind-cats" data-kind="saving">
        <legend className="mb-1">Which way?</legend>
        <div className="flex flex-wrap">
          <label className="chip">
            <input type="radio" name="direction" value="in" defaultChecked={!takingOut} />
            Put in
          </label>
          <label className="chip">
            <input type="radio" name="direction" value="out" defaultChecked={takingOut} />
            Take out
          </label>
        </div>
      </fieldset>

      {usable.length > 1 && (
        <fieldset className="kind-cats moved-to" data-kind="saving">
          <legend className="mb-1">Moved to</legend>
          <div className="flex flex-wrap">
            <label className="chip">
              <input type="radio" name="to_account" value="" defaultChecked={!editing?.to_account_id} />
              It stays where it is
            </label>
            {usable.map((a) => (
              <label key={a.id} className="chip">
                <input type="radio" name="to_account" value={a.id} defaultChecked={a.id === editing?.to_account_id} />
                <CategoryIcon icon={a.icon} size={24} />
                {a.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-1">When?</legend>
        <div className="flex flex-wrap items-center">
          {thisMonth && !editing && (
            <>
              <label className="chip">
                <input type="radio" name="when" value="today" defaultChecked />
                Today
              </label>
              <label className="chip">
                <input type="radio" name="when" value="yesterday" />
                Yesterday
              </label>
            </>
          )}
          <label className="chip">
            <input type="radio" name="when" value="date" defaultChecked={!thisMonth || !!editing} />
            Another day
          </label>
          <input
            name="occurred_on"
            type="date"
            aria-label="Date"
            defaultValue={editing?.occurred_on ?? (thisMonth ? today() : `${month}-01`)}
            className="field when-date"
          />
        </div>
      </fieldset>

      {editing ? (
        <div className="popup-actions">
          <PopupLink href={tossHref} className="lead px-2 text-red underline" replace>
            Toss this entry
          </PopupLink>
          <PopupCancel />
          <SubmitButton sfx="confirm">Save changes</SubmitButton>
        </div>
      ) : (
        <SubmitButton className="btn btn-primary py-3!" sfx="none">
          Save entry
        </SubmitButton>
      )}
    </form>
  );
}

/**
 * The pop-ups that change an entry (?edit=<id>) or ask before tossing one (?del=<id>).
 * Closing one only takes that off the address, so the filter and page shown stay.
 */
export function EntryPopups({
  entries,
  error,
  ...form
}: EntryFormData & {
  /** The month's entries: the ones that can be opened here. */
  entries: Transaction[];
  /** What the server said about the edit it was sent, shown in the pop-up of that entry. */
  error?: { message: string; entry: string };
}) {
  const query = useSearchParams();
  const editing = entries.find((t) => t.id === query.get("edit"));
  const tossing = entries.find((t) => t.id === query.get("del"));
  return (
    <>
      {tossing && (
        <ParamPopup param="del" title="Toss this entry?" size="small">
          <p role="alert">
            {tossing.note ?? tossing.category.name}, {money(tossing.amount)}, {dayLong(tossing.occurred_on)}.
          </p>
          <div className="popup-actions">
            <PopupCancel>No, keep it</PopupCancel>
            <form action={deleteTransaction}>
              <input type="hidden" name="id" value={tossing.id} />
              <input type="hidden" name="m" value={form.month} />
              <SubmitButton pending="…" sfx="delete">
                Yes, toss it
              </SubmitButton>
            </form>
          </div>
        </ParamPopup>
      )}
      {editing && !tossing && (
        <ParamPopup param="edit" title="Edit entry" size="large">
          {error?.entry === editing.id && (
            <p className="mb-3 text-red" role="alert">
              {error.message}
            </p>
          )}
          <EntryForm key={editing.id} editing={editing} {...form} />
        </ParamPopup>
      )}
    </>
  );
}
