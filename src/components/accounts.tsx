// Accounts shown the way a party is: one slot each, with an icon, the balance and
// an HP bar that drains as the month's spending comes out of that account.
import Link from "next/link";
import type { CSSProperties } from "react";
import { money } from "@/lib/format";
import type { AccountHealth, Split } from "@/lib/money";
import { ViewSlot } from "./account-view";
import { CategoryIcon, hpTone } from "./ui";

export const ACCOUNT_KIND_LABEL = { bank: "Bank", ewallet: "E-wallet", cash: "Cash", card: "Card" } as const;

export function AccountParty({
  rows,
  current,
  compact,
  pick,
}: {
  /** Each account with its HP and how its balance splits into saved and free. */
  rows: (AccountHealth & Split)[];
  /** The account that is open, on the Accounts screen. */
  current?: string;
  /** A tighter strip, for the start menu. */
  compact?: boolean;
  /** On the Pokémon screen: a tap looks at the account in place, and the one looked at is lit (see ViewSlot). */
  pick?: boolean;
}) {
  return (
    <ul className={`account-party ${compact ? "compact" : ""}`}>
      {rows.map(({ account, balance, ratio, saved, free, dipped }) => {
        const state = balance < 0 ? "out" : account.id === current ? "active" : "";
        const body = (
          <>
              <CategoryIcon icon={account.icon} size={compact ? 30 : 40} />
              <span className="party-info">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 break-words font-display text-[0.6rem] leading-relaxed uppercase">{account.name}</span>
                  {!compact && <span className="shrink-0 text-muted">{ACCOUNT_KIND_LABEL[account.kind]}</span>}
                </span>
                <span className="hpbar" role="meter" aria-label={`${account.name}: share left after this month's spending`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)}>
                  <span style={{ width: `${ratio * 100}%`, background: `var(--${hpTone(ratio)})` }} />
                </span>
                {/* What can be spent, with what is set aside beside it. A savings account is all set aside. */}
                <span className="flex items-baseline justify-between gap-2 leading-none">
                  {saved > 0 && !compact ? (
                    <span className={`legend ${dipped > 0 ? "text-red" : "text-muted"}`} style={{ "--tone": "var(--c7)" } as CSSProperties}>
                      {account.is_savings ? "Savings" : dipped > 0 ? `${money(saved)} saved, ${money(dipped)} spent` : `${money(saved)} saved`}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className={balance < 0 ? "text-red" : ""}>{money(account.is_savings ? saved : free)}</span>
                </span>
              </span>
          </>
        );
        return (
          <li key={account.id}>
            {pick ? (
              <ViewSlot id={account.id} state={balance < 0 ? "out" : ""}>
                {body}
              </ViewSlot>
            ) : (
              <Link href={`/accounts?a=${account.id}`} className={`party-slot ${state}`} data-sfx="chip" aria-current={account.id === current ? "true" : undefined}>
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
