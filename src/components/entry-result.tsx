/* eslint-disable @next/next/no-img-element -- tiny remote pixel sprites and GIFs */
// What you see right after logging an entry: spending hits your partner's HP,
// income heals it, savings go to the PC, and enough XP levels it up or evolves it.
// Everything is worked out from the entry and the month's totals; nothing is stored.
import Link from "next/link";
import { deleteTransaction } from "@/lib/actions";
import { money, monthLabel } from "@/lib/format";
import { getPlayer, summarizeMonth, walletHp, withEntry, withXp, xpFor } from "@/lib/game";
import { partnerAt, sprite } from "@/lib/partners";
import type { Kind, MonthTotal } from "@/lib/types";
import { AutoClose } from "./auto-close";
import { PlayOnMount } from "./sound";
import { SubmitButton } from "./submit";
import { Typewriter } from "./typewriter";
import { Bar, hpTone } from "./ui";

/** The address parameters a save adds to show this result (afterSave in actions.ts). */
const RESULT_PARAMS = ["kind", "cat", "saved", "id", "t", "acct"];

export function EntryResult({
  kind,
  amount,
  categoryName,
  month,
  totals,
  opening = 0,
  partnerId,
  names,
  entryId,
  from,
  view,
  countsFor,
  takenOut,
}: {
  kind: Kind;
  amount: number;
  categoryName: string;
  month: string;
  totals: MonthTotal[];
  /** The total of the accounts' opening balances, which "Money" starts from. */
  opening?: number;
  partnerId: string | undefined;
  /** Pokémon names by dex number, for partners that were caught rather than chosen as starters. */
  names: string[];
  /** The entry just saved, so it can be undone or edited from here. */
  entryId: string;
  /** "home" when the entry was logged from Home, so Undo comes back there. */
  from?: "home";
  /** On Home, the account being looked at, so Undo comes back to it. */
  view?: string;
  /** Income only: the month it counts for, when that is not the month it landed in (see payMonth). */
  countsFor?: string;
  /** Savings only: the money was taken back out. */
  takenOut?: boolean;
}) {
  const current = summarizeMonth(totals, month, opening);
  const player = getPlayer(totals);
  const gain = xpFor(kind, amount, takenOut);

  // The totals already include this entry; take it off to see where things stood before.
  // Pay brought forward is not in this month's totals at all, so nothing here moved.
  const early = kind === "income" && !!countsFor && countsFor !== month;
  const before = early ? current : withEntry(current, kind, takenOut ? amount : -amount);
  const after = current;
  const levelBefore = withXp(player, -gain).level;
  const levelAfter = player.level;

  const was = partnerAt(partnerId, levelBefore, names);
  const now = partnerAt(partnerId, levelAfter, names);
  const name = was?.name ?? "Your partner";
  const leveledUp = levelAfter > levelBefore;
  const evolved = leveledUp && was && now && was.dex !== now.dex;

  const lines: string[] = [];
  if (kind === "expense") {
    lines.push(`Wild ${categoryName.toUpperCase()} appeared! It hit for ${money(amount)}.`);
    const share = after.income > 0 ? amount / after.income : 0;
    if (share >= 0.1) lines.push("It's super effective!");
    else if (share > 0 && share <= 0.01) lines.push("It's not very effective…");
    lines.push(
      after.income > 0 && after.remaining <= 0
        ? `${name} fainted! ${monthLabel(month)} is ${money(-after.remaining)} over its pay.`
        : `${name} has ${money(Math.max(0, after.remaining))} HP left.`,
    );
  } else if (early) {
    lines.push(`${money(amount)} came in. It counts as pay for ${monthLabel(countsFor)}.`);
  } else if (kind === "income") {
    lines.push(`${name} recovered ${money(amount)} HP!`);
  } else if (takenOut) {
    lines.push(`${money(amount)} was taken out of the PC. It is free to spend again.`);
    if (after.income > 0) lines.push(`${name} has ${money(Math.max(0, after.remaining))} HP left.`);
  } else {
    lines.push(`${money(amount)} was stored safely in the PC.`);
  }
  // Taking savings out gives back the XP that saving them earned.
  if (gain < 0) lines.push(levelAfter < levelBefore ? `${name} lost ${-gain} XP and is back at Lv ${levelAfter}.` : `${name} lost ${-gain} XP.`);
  else lines.push(leveledUp ? `${name} gained ${gain} XP and grew to Lv ${levelAfter}!` : `${name} gained ${gain} XP.`);
  if (evolved) lines.push(`What? ${was.name} is evolving!`, `Congratulations! ${was.name} evolved into ${now.name}!`);

  const hp = walletHp(after);
  return (
    <AutoClose text={lines.join("\n")} drop={RESULT_PARAMS} label="Entry result" className="box flex flex-col gap-3">
      {now && was && (
        <div className="flex items-center gap-4">
          <div className="relative grid size-24 shrink-0 place-items-center">
            {evolved ? (
              <>
                <img src={sprite.pokemon(was.dex)} alt="" className="pixel evolve-old absolute h-20" />
                <img src={sprite.pokemon(now.dex)} alt="" className="pixel evolve-new h-20" />
              </>
            ) : (
              <img src={sprite.pokemon(now.dex)} alt="" className={`pixel fx-${kind} h-20`} />
            )}
            <span className={`float-num ${kind === "expense" ? "text-red" : "text-green"}`}>
              {kind === "expense" ? "−" : "+"}
              {money(amount)}
            </span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 font-display text-[0.65rem] leading-relaxed">
              <span>{now.name}</span>
              <span>Lv {levelAfter}</span>
            </div>
            <div className="grid grid-cols-[1.75rem_1fr] items-center gap-x-1">
              <span className="font-display text-[0.6rem] text-gold">HP</span>
              <Bar ratio={hp} from={walletHp(before)} tone={hpTone(hp)} slow label="Share of this month's income left" />
            </div>
            <p className="text-right leading-none">
              {money(Math.max(0, after.remaining))} / {money(after.income)}
            </p>
          </div>
        </div>
      )}
      <Typewriter lines={lines} plain />
      <div className="flex flex-wrap items-center justify-end gap-x-4">
        <Link href={`/log?m=${month}&edit=${entryId}`} className="text-blue underline">
          Edit
        </Link>
        <form action={deleteTransaction}>
          <input type="hidden" name="id" value={entryId} />
          <input type="hidden" name="m" value={month} />
          <input type="hidden" name="undo" value="1" />
          {from && <input type="hidden" name="from" value={from} />}
          {view && <input type="hidden" name="a" value={view} />}
          <SubmitButton className="btn" pending="Undoing…" sfx="delete">
            Undo
          </SubmitButton>
        </form>
      </div>
      <PlayOnMount
        sounds={[
          kind === "expense" ? "hit" : kind === "income" ? "heal" : "deposit",
          ...(evolved ? (["evolve"] as const) : leveledUp ? (["levelUp"] as const) : []),
        ]}
      />
    </AutoClose>
  );
}
