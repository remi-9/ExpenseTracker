/* eslint-disable @next/next/no-img-element -- tiny remote pixel sprites */
// Small pixel-styled pieces shared by every page.
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { dayLabel, money, monthLabel, shiftMonth } from "@/lib/format";
import type { Split } from "@/lib/money";
import { sprite } from "@/lib/partners";
import { LinkPending } from "./submit";
import type { Transaction } from "@/lib/types";

export function Panel({
  title,
  aside,
  children,
  className = "",
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`box ${className}`}>
      {title && (
        <header className="panel-title">
          <h2>{title}</h2>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

type Tone = "green" | "gold" | "red" | "blue";

/** Tone for a health-style bar: green when healthy, gold when low, red when critical. */
export const hpTone = (ratio: number): Tone => (ratio > 0.5 ? "green" : ratio > 0.2 ? "gold" : "red");

const percent = (ratio: number) => Math.round(Math.max(0, Math.min(1, ratio || 0)) * 100);

/** A pixel meter. It fills from `from` (default empty) to `ratio` when it appears. */
export function Bar({
  ratio,
  from = 0,
  tone = "green",
  slow,
  label,
}: {
  ratio: number;
  from?: number;
  tone?: Tone;
  /** Start late and move slowly, for the HP change after an entry. */
  slow?: boolean;
  label: string;
}) {
  const fill = percent(ratio);
  return (
    <div
      className={`bar ${slow ? "slow" : ""}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={fill}
      style={{ "--fill": fill, "--from": percent(from), "--tone": `var(--${tone})` } as CSSProperties}
    >
      <span />
    </div>
  );
}

/** Previous and next links around the month name. They change ?m= on the current page. */
export function MonthPicker({ month, path }: { month: string; path: string }) {
  const href = (n: number) => `${path}?m=${shiftMonth(month, n)}`;
  return (
    <nav aria-label="Month" className="flex items-center justify-between gap-2">
      {/* The month before is fetched ahead, so stepping back to it does not wait for the server. */}
      <Link href={href(-1)} prefetch className="btn" aria-label="Previous month" data-sfx="page">
        <LinkPending>◀</LinkPending>
      </Link>
      <h1 className="font-display text-center text-sm leading-relaxed">{monthLabel(month)}</h1>
      <Link href={href(1)} className="btn" aria-label="Next month" data-sfx="page">
        <LinkPending>▶</LinkPending>
      </Link>
    </nav>
  );
}

/** A category's icon: an item sprite ("nugget"), a Pokémon ("pkmn-25"), or the emoji as typed. */
export function CategoryIcon({ icon, size = 30 }: { icon: string; size?: number }) {
  if (!/^[a-z0-9-]+$/.test(icon)) return <span aria-hidden>{icon} </span>;
  const src = icon.startsWith("pkmn-") ? sprite.icon(Number(icon.slice(5))) : sprite.item(icon);
  return <img src={src} alt="" width={size} height={size} className="pixel icon" />;
}

/**
 * A screen's main column and side column, side by side on a wide window. Narrower
 * windows stack them, main first, just as if they were not wrapped, so phones keep
 * their layout. `split` sets the widths: "main" wider (3:2), "even", or "side" wider.
 */
export function Columns({
  children,
  side,
  split = "main",
  from = "wide",
}: {
  children: ReactNode;
  side: ReactNode;
  split?: "main" | "even" | "side";
  /** "wider" waits for a window of 1400px, for screens whose columns need the room. */
  from?: "wide" | "wider";
}) {
  return (
    <div className="columns" data-split={split} data-from={from}>
      <div className="columns-part">{children}</div>
      <div className="columns-part">{side}</div>
    </div>
  );
}

/** A plain dialog box, used for error messages. Narration uses <Typewriter />. */
export function Dialog({ children, tone }: { children: ReactNode; tone?: "error" }) {
  return (
    <p className={`box text-xl ${tone === "error" ? "text-red" : ""}`} role={tone === "error" ? "alert" : undefined}>
      {children}
    </p>
  );
}

/** Entries in aligned columns: date, what, amount. */
export function EntryList({ entries }: { entries: Transaction[] }) {
  return (
    <ul className="entries">
      {entries.map((t) => (
        <li key={t.id}>
          <span className="text-muted">{dayLabel(t.occurred_on)}</span>
          <EntryWhat entry={t} />
          <EntryAmount entry={t} />
        </li>
      ))}
    </ul>
  );
}

export function EntryWhat({ entry: t }: { entry: Transaction }) {
  return (
    <span className="min-w-0 break-words">
      <CategoryIcon icon={t.category.icon} />
      {t.category.name}
      {t.taken_out && <span className="ml-3 text-muted">Taken out</span>}
      {t.note && <span className="ml-3 text-muted">{t.note}</span>}
    </span>
  );
}

export function EntryAmount({ entry: t }: { entry: Transaction }) {
  return (
    <span className={`amount ${t.category.kind === "income" ? "text-green" : ""}`}>
      {/* Savings taken back out are free to spend again. */}
      {t.category.kind === "income" || t.taken_out ? "+" : "−"}
      {money(t.amount)}
    </span>
  );
}

/**
 * Under a balance: one bar in two colours, what is free to spend then what is saved,
 * with each part named and its amount beneath. Shows nothing when no part is saved.
 */
export function SplitBar({ split, savings }: { split: Split; savings?: boolean }) {
  if (split.saved <= 0) return null;
  const kept = split.saved - split.dipped;
  const free = Math.max(0, split.free);
  return (
    <div className="stash">
      <div className="stash-bar" role="img" aria-label={`${money(free)} free to spend, ${money(split.saved)} saved`}>
        {free > 0 && <span className="stash-free" style={{ flexGrow: free }} />}
        {kept > 0 && <span className="stash-saved" style={{ flexGrow: kept }} />}
        {split.dipped > 0 && <span className="stash-dipped" style={{ flexGrow: split.dipped }} />}
      </div>
      {savings ? (
        <p className="stash-note legend" style={{ "--tone": "var(--c7)" } as CSSProperties}>
          Savings account: all of it is saved
        </p>
      ) : (
        <dl className="stash-parts">
          <div>
            <dt className="legend" style={{ "--tone": "var(--green)" } as CSSProperties}>
              Free to spend
            </dt>
            <dd>{money(free)}</dd>
          </div>
          <div>
            <dt className="legend" style={{ "--tone": "var(--c7)" } as CSSProperties}>
              Saved
            </dt>
            <dd>{money(split.saved)}</dd>
          </div>
        </dl>
      )}
      {split.dipped > 0 && <p className="text-red">Dipped into savings by {money(split.dipped)}</p>}
    </div>
  );
}
