"use client";

// Home looks at one account at a time, or all of them. Every account's figures arrive
// with the page, so changing account happens here in the browser, with no trip to the
// server: the address keeps the choice (`a`), and the parts of Home that depend on it
// read it from there. The Pokémon screen picks an account the same way, and Bill's PC
// a bill (`b`).
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import { Icon } from "./sprite";
import { CategoryIcon } from "./ui";

const Views = createContext<{ ids: string[]; fallback: string; param: string }>({ ids: [], fallback: "all", param: "a" });

/**
 * Wraps a screen. `ids` are the views on offer; `fallback` is the one shown when the
 * address names none; `param` is the address parameter that holds the choice.
 */
export function AccountViews({ ids, fallback, param = "a", children }: { ids: string[]; fallback: string; param?: string; children: ReactNode }) {
  return <Views value={{ ids, fallback, param }}>{children}</Views>;
}

/** The view being looked at: an account id, or "all". */
export function useAccountView(): string {
  const { ids, fallback, param } = useContext(Views);
  const asked = useSearchParams().get(param);
  return asked && ids.includes(asked) ? asked : fallback;
}

/** Shows its children only while `view` is the one being looked at. */
export function WhenView({ view, children }: { view: string; children: ReactNode }) {
  return useAccountView() === view ? children : null;
}

export type ViewTab = { id: string; name: string; icon: string };

/** The account tabs. A plain click swaps the view in place; the links still work on their own. */
export function ViewTabs({ tabs, month }: { tabs: ViewTab[]; month: string }) {
  const current = useAccountView();
  return (
    <nav className="glance-tabs" aria-label="Accounts" data-menu>
      {tabs.map((tab) => {
        const href = `/?m=${month}&a=${tab.id}`;
        return (
          <a
            key={tab.id}
            href={href}
            data-sfx="chip"
            aria-current={tab.id === current ? "true" : undefined}
            title={tab.name}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              // Next.js keeps the address and useSearchParams in step with this, without asking the server.
              window.history.replaceState(null, "", href);
            }}
          >
            <CategoryIcon icon={tab.icon} size={tab.icon.startsWith("pkmn-") ? 40 : 30} />
            <span>{tab.name}</span>
          </a>
        );
      })}
    </nav>
  );
}

/** A hidden form field holding the view, so a save comes back to the same account. */
export function ViewField({ name }: { name: string }) {
  return <input type="hidden" name={name} value={useAccountView()} />;
}

/** The account choices on a quick-log form, starting on the account being looked at. */
export function ViewAccountChips({ accounts, preferred }: { accounts: { id: string; name: string }[]; preferred?: string }) {
  const view = useAccountView();
  const start = accounts.find((a) => a.id === view)?.id ?? accounts.find((a) => a.id === preferred)?.id ?? accounts[0]?.id;
  return (
    // Keyed by the view, so looking at another account moves the choice to it.
    <div key={view} className="flex flex-wrap">
      {accounts.map((a) => (
        <label key={a.id} className="chip">
          <input type="radio" name="account" value={a.id} defaultChecked={a.id === start} />
          {a.name}
        </label>
      ))}
    </div>
  );
}

/** "Check": compare the account being looked at with what the bank shows. */
export function ViewCheckLink() {
  const view = useAccountView();
  return (
    <Link href={view === "all" ? "/accounts" : `/accounts?a=${view}&check=1`} className="menu-item" data-sfx="confirm" title="Compare with what the bank shows">
      <Icon name="check" size={24} />
      <span>Check</span>
    </Link>
  );
}

/**
 * One account in the party on the Pokémon screen: a tap looks at that account, in place.
 * `state` is the slot's own class ("out" when overdrawn); the one being looked at is "active".
 */
export function ViewSlot({ id, state, children }: { id: string; state: string; children: ReactNode }) {
  const current = useAccountView() === id;
  const href = `/accounts?a=${id}`;
  return (
    <a
      href={href}
      className={`party-slot ${state || (current ? "active" : "")}`}
      data-sfx="chip"
      aria-current={current ? "true" : undefined}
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

/** A link that looks at another view in place. `href` is where the same choice lives in the address. */
export function ViewLink({ id, href, className, children }: { id: string; href: string; className: string; children: ReactNode }) {
  const current = useAccountView() === id;
  return (
    <a
      href={href}
      className={className}
      data-sfx="chip"
      aria-current={current ? "true" : undefined}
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
