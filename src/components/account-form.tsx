/* eslint-disable @next/next/no-img-element -- tiny remote pixel sprites */
"use client";

// The account form, in its two pop-ups on the Pokémon screen: "Edit" for the account
// being looked at, and "New account". Both arrive with the page and open in the browser.
import { useState } from "react";
import { saveAccount } from "@/lib/actions";
import { sprite } from "@/lib/partners";
import type { Account, AccountKind } from "@/lib/types";
import { useAccountView } from "./account-view";
import { ACCOUNT_KIND_LABEL } from "./accounts";
import { ParamPopup, PopupCancel } from "./popup";
import { SubmitButton } from "./submit";

// The first 151 Pokémon are offered as an account's guardian.
const GUARDIANS = Array.from({ length: 151 }, (_, i) => i + 1);

export function AccountForms({
  accounts,
  names,
  demo,
  error,
}: {
  accounts: Account[];
  /** Pokémon names by dex number. */
  names: string[];
  /** Demo mode: accounts cannot be changed. */
  demo: boolean;
  /** A form that came back with an error: which pop-up it was in, and for which account. */
  error?: { message: string; popup: "edit" | "new"; account?: string };
}) {
  const view = useAccountView();
  const editing = accounts.find((a) => a.id === view);
  const back = editing ? `/accounts?a=${editing.id}` : "/accounts";
  const errorIn = (popup: "edit" | "new") => (error?.popup === popup && (popup === "new" || error.account === view) ? error.message : undefined);
  return (
    <>
      {editing && (
        <ParamPopup param="edit" title={`Edit ${editing.name}`} size="large" closeHref={back}>
          <Fields key={editing.id} editing={editing} names={names} demo={demo} error={errorIn("edit")} />
        </ParamPopup>
      )}
      <ParamPopup param="new" title="New account" size="large" closeHref={back}>
        <Fields names={names} demo={demo} error={errorIn("new")} />
      </ParamPopup>
    </>
  );
}

function Fields({ editing, names, demo, error }: { editing?: Account; names: string[]; demo: boolean; error?: string }) {
  // The 151 guardians are only drawn once the list is opened.
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      {error && (
        <p className="mb-3 text-red" role="alert">
          {error}
        </p>
      )}
      {demo && <p className="mb-2 text-muted">Demo mode: accounts can be changed once Supabase is connected.</p>}
      <form action={saveAccount} className="grid gap-3 sm:grid-cols-2">
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <label className="flex flex-col gap-1">
          Name
          <input name="name" required defaultValue={editing?.name} placeholder="e.g. Savings account" className="field" />
        </label>
        <label className="flex flex-col gap-1">
          Opening balance
          <input name="opening_balance" inputMode="decimal" defaultValue={editing?.opening_balance ?? ""} placeholder="Before your first entry" className="field" />
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="mb-1">Kind</legend>
          <div className="flex flex-wrap">
            {(Object.keys(ACCOUNT_KIND_LABEL) as AccountKind[]).map((kind) => (
              <label key={kind} className="chip">
                <input type="radio" name="kind" value={kind} defaultChecked={kind === (editing?.kind ?? "bank")} />
                {ACCOUNT_KIND_LABEL[kind]}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="mb-1">What is it for?</legend>
          <div className="flex flex-wrap">
            <label className="chip">
              <input type="radio" name="is_savings" value="0" defaultChecked={!editing?.is_savings} />
              Everyday money
            </label>
            <label className="chip">
              <input type="radio" name="is_savings" value="1" defaultChecked={!!editing?.is_savings} />
              Savings
            </label>
          </div>
          <p className="mt-1 text-muted">Everything in a savings account counts as saved, and none of it as free to spend.</p>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="mb-1">Guardian</legend>
          <details onToggle={(event) => event.currentTarget.open && setChoosing(true)}>
            <summary className="cursor-pointer text-muted">
              Choose a Pokémon to stand for this account ({GUARDIANS.length}). Leave it and one is picked by kind.
            </summary>
            {choosing && (
              <div className="icon-grid">
                {GUARDIANS.map((dex) => (
                  <label key={dex} className="chip p-0.5!" title={names[dex - 1] ?? `No. ${dex}`}>
                    <input type="radio" name="icon" value={`pkmn-${dex}`} defaultChecked={editing?.icon === `pkmn-${dex}`} aria-label={names[dex - 1] ?? `No. ${dex}`} />
                    <img src={sprite.icon(dex)} alt="" width={40} height={30} className="pixel" loading="lazy" />
                  </label>
                ))}
              </div>
            )}
          </details>
          {/* Until the list is opened, the account keeps the guardian it has. */}
          {!choosing && editing && <input type="hidden" name="icon" value={editing.icon} />}
        </fieldset>
        <div className="popup-actions sm:col-span-2">
          <PopupCancel />
          <SubmitButton pending="Saving…" sfx="confirm">
            {editing ? "Save changes" : "Add account"}
          </SubmitButton>
        </div>
      </form>
    </>
  );
}
