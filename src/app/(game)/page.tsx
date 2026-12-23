/* eslint-disable @next/next/no-img-element -- tiny remote pixel sprites */
import Link from "next/link";
import { CategoryPicker } from "@/components/category-picker";
import { EntryResult } from "@/components/entry-result";
import { AccountViews, ViewAccountChips, ViewCheckLink, ViewField, ViewTabs, WhenView, type ViewTab } from "@/components/account-view";
import { Glance } from "@/components/glance";
import { MoveForm } from "@/components/move-form";
import { NoteField } from "@/components/note-field";
import { LowHpAlarm } from "@/components/nav";
import { PartnerPicker, PartnerSprite, type Mood } from "@/components/partner";
import { Popup } from "@/components/popup";
import { Scene } from "@/components/scene";
import { SceneBox } from "@/components/scene-box";
import { Scroll } from "@/components/scroll";
import { weatherFor } from "@/lib/scene";
import { Sky, TeamWalkers, Wander } from "@/components/scene-life";
import { PlayOnMount } from "@/components/sound";
import { SubmitButton } from "@/components/submit";
import { TossedNotice } from "@/components/tossed";
import { Typewriter } from "@/components/typewriter";
import { Bar, Dialog, EntryList, hpTone, MonthPicker, Panel } from "@/components/ui";
import { Icon, type IconName } from "@/components/sprite";
import { WildPokemon } from "@/components/wild";
import { addTransaction } from "@/lib/actions";
import {
  getAccountNet,
  getAccounts,
  getBillPayments,
  getBills,
  getCategories,
  getCaught,
  getMonthTotals,
  getNoteHints,
  getOptions,
  getPartnerId,
  getPokemonNames,
  getRecentCategories,
  getSavings,
  getTrainerId,
  getTransactionsFrom,
  getTransfersFrom,
  getTeam,
} from "@/lib/data";
import { money, monthLabel, parseMonth, shiftMonth, today } from "@/lib/format";
import { getPlayer, getQuests, isShiny, payMonth, summarizeMonth, walletHp, type MonthSummary } from "@/lib/game";
import {
  accountBalances,
  accountDeltas,
  accountMonth,
  accountSplits,
  billsFor,
  dailyBalances,
  daysIn,
  needsPaying,
  openingTotal,
  savedByAccount,
  totalSplit,
} from "@/lib/money";
import { MAX_DEX, partnerAt, sprite } from "@/lib/partners";
import { startCategory } from "@/lib/picks";
import type { Account, Category, Kind } from "@/lib/types";

/** The quick-log pop-ups: what each asks, and where the money goes or comes from. */
const QUICK: { kind: Kind; label: string; title: string; account: string; icon: IconName }[] = [
  { kind: "expense", label: "Spent", title: "Spent", account: "From", icon: "spent" },
  { kind: "income", label: "Earned", title: "Earned", account: "Into", icon: "earned" },
  { kind: "saving", label: "Saved", title: "Savings", account: "Kept in", icon: "saved" },
];
const DONE: Record<string, string> = { moved: "Money moved.", restored: "Restored." };
function moodFor(s: MonthSummary): Mood {
  if (s.income === 0) return s.expense > 0 ? "worried" : "happy";
  if (s.remaining <= 0) return "fainted";
  return walletHp(s) <= 0.2 ? "worried" : "happy";
}

function narrate(s: MonthSummary, month: string, name: string): string {
  const label = monthLabel(month);
  if (s.income === 0 && s.expense === 0) return `Nothing logged for ${label} yet.`;
  if (s.income === 0) return `${money(s.expense)} spent, no pay logged yet.`;
  if (s.remaining < 0) return `${name} fainted! ${money(-s.remaining)} over this month's pay.`;
  if (walletHp(s) <= 0.2) return `${name} is tired. ${money(s.remaining)} left.`;
  return `${name} is in good shape. ${money(s.remaining)} left.`;
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    m?: string;
    /** The account being looked at, or "all". Without it, the first account. */
    a?: string;
    done?: string;
    /** Set by a quick log: what was saved, to play its result here. */
    saved?: string;
    cat?: string;
    acct?: string;
    id?: string;
    t?: string;
    error?: string;
    /** After Undo: the id of the entry tossed, so the message can offer Restore. */
    r?: string;
  }>;
}) {
  const params = await searchParams;
  const month = parseMonth(params.m);
  const first = `${month}-01`;
  const [categories, totals, since, moves, partnerId, trainerId, caught, names, accounts, net, savings, bills, payments, options, hints, recentCategories, team] = await Promise.all([
    getCategories(),
    getMonthTotals(),
    // Everything from the first of the month onwards: a balance is worked back from what it is now.
    getTransactionsFrom(first),
    getTransfersFrom(first),
    getPartnerId(),
    getTrainerId(),
    getCaught(),
    getPokemonNames(),
    getAccounts(),
    getAccountNet(),
    getSavings(),
    getBills(),
    getBillPayments(month),
    getOptions(),
    getNoteHints(),
    getRecentCategories(),
    getTeam(),
  ]);
  const monthEnd = `${shiftMonth(month, 1)}-01`;
  const transactions = since.filter((t) => t.occurred_on < monthEnd);
  const transfers = moves.filter((t) => t.occurred_on < monthEnd);

  const opening = openingTotal(accounts);
  const summary = summarizeMonth(totals, month, opening);
  const player = getPlayer(totals);
  const partner = partnerAt(partnerId, player.level, names);

  if (!partner) {
    return (
      <>
        <Typewriter
          lines={[
            "Welcome to the world of budgeting, trainer!",
            "Choose who will guard your wallet.",
          ]}
        />
        <Panel title="Choose your partner">
          <PartnerPicker />
          <p className="mt-2 text-muted">You can switch later in Setup.</p>
        </Panel>
      </>
    );
  }

  const hp = walletHp(summary);
  const mood = moodFor(summary);
  const weather = weatherFor(summary);
  // The partner reacts once to an entry just saved from Home.
  const justSaved = params.id && Number(params.saved) > 0 ? categories.find((c) => c.id === params.cat)?.kind : undefined;
  const quests = getQuests(categories, totals, month);
  const shiny = isShiny(quests, summary);
  const nextQuest = quests.find((q) => q.saving && !q.complete);

  // One line on the month, and at most one more: bills that need paying, else the next quest.
  const lines = [narrate(summary, month, partner.name)];
  const statuses = billsFor(month, bills, payments, today());
  const pressing = needsPaying(statuses);
  if (pressing.length > 0) {
    const first = pressing.slice(0, 2).map((s) => s.bill.name).join(", ");
    lines.push(`Bills due: ${first}${pressing.length > 2 ? ` and ${pressing.length - 2} more` : ""}.`);
  } else if (shiny) lines.push(`Every quest is done. ${partner.name} is shining!`);
  else if (nextQuest) lines.push(`${money(nextQuest.target - nextQuest.done)} more in ${nextQuest.category.name} finishes a quest.`);

  // Home looks at one account at a time, or all of them ("all"). Every view is worked out
  // here and sent along, so changing account in the browser needs nothing more from the
  // server (see account-view.tsx). Without a choice in the address, it is the first account.
  const usable = accounts.filter((a) => !a.archived_at);
  const tabs: ViewTab[] = [...usable.map(({ id, name, icon }) => ({ id, name, icon })), { id: "all", name: "All", icon: "poke-ball" }];
  const fallback = usable[0]?.id ?? "all";
  // The view the address asks for: where a save or an undo comes back to.
  const view = tabs.some((t) => t.id === params.a) ? params.a! : fallback;
  // How each balance splits into saved and free to spend, as the month shown ended.
  const closing = accountBalances(accounts, net).map((b) => {
    const days = dailyBalances(b.balance, accountDeltas(b.account.id, since, moves), month, today()).days;
    return { account: b.account, balance: days[days.length - 1]?.balance ?? b.balance };
  });
  const splits = accountSplits(closing, savedByAccount(savings.filter((s) => s.occurred_on < monthEnd)));
  const everything = totalSplit(splits);
  const views = tabs.map((tab) => {
    const account = usable.find((a) => a.id === tab.id);
    const figures = accountMonth(account?.id ?? null, transactions, transfers);
    // What it holds now: the account's own balance, or everything ever earned less everything spent.
    const holds = account ? accountBalances([account], net)[0].balance : summarizeMonth(totals, "9999-12", opening).balance;
    const line = dailyBalances(holds, accountDeltas(account?.id ?? null, since, moves), month, today());
    const balance = line.days[line.days.length - 1]?.balance ?? holds;
    return {
      id: tab.id,
      account,
      figures,
      line,
      // Every account together adds each one up; money in no account at all is free.
      split: account
        ? splits.find((s) => s.account.id === account.id)!
        : { ...everything, holds: balance, free: Math.round((everything.free + balance - everything.holds) * 100) / 100 },
      went: figures.went.flatMap(({ category_id, total }) => {
        const c = categories.find((c) => c.id === category_id);
        return c ? [{ id: c.id, name: c.name, icon: c.icon, total }] : [];
      }),
      recent: account ? transactions.filter((t) => t.account_id === account.id || t.to_account_id === account.id) : transactions,
    };
  });

  const savedCategory = categories.find((c) => c.id === params.cat);
  const savedAmount = Number(params.saved);
  const savedEntry = transactions.find((t) => t.id === params.id);

  // The name, level and HP, as a battle shows them: in both sizes of the scene.
  const statusBox = (
    <div className="hpbox hpbox-me scene-status">
      <div className="flex items-baseline justify-between gap-2 font-display text-[0.65rem] leading-relaxed">
        <span>
          {partner.name}
          {shiny && <span className="star" title="Shiny" />}
        </span>
        <span>Lv {player.level}</span>
      </div>
      <div className="grid grid-cols-[1.75rem_1fr] items-center gap-x-1">
        <span className="font-display text-[0.6rem] text-gold">HP</span>
        <Bar ratio={hp} tone={hpTone(hp)} label="Share of this month's pay left" />
      </div>
      <p className="text-right leading-none">
        {money(Math.max(0, summary.remaining))} / {money(summary.income)}
      </p>
    </div>
  );
  // Something different rustles in the grass each day.
  const peeking = 1 + ((Number(today().replaceAll("-", "")) * 7) % MAX_DEX);

  return (
    <>
      {params.error && (
        <>
          <PlayOnMount sounds={["error"]} />
          <Dialog tone="error">{params.error}</Dialog>
        </>
      )}
      {/* The low-HP chirp, when this month's pay is nearly gone. */}
      {summary.income > 0 && hp <= 0.2 && month === parseMonth() && <LowHpAlarm />}
      {params.done && DONE[params.done] && <Dialog>{DONE[params.done]}</Dialog>}
      {params.done === "tossed" && params.r && (
        <TossedNotice message="Entry tossed." id={params.r} back={view === "all" || !params.a ? "/" : `/?a=${encodeURIComponent(params.a)}`} month={month} />
      )}
      {/* Wide windows: the account and the scene on the left, the jobs and the latest
          entries on the right (placed by .home-grid in globals.css). Phones: this order. */}
      <AccountViews ids={tabs.map((t) => t.id)} fallback={fallback}>
      <div className="home-grid">
        <MonthPicker month={month} path="/" />

        {savedAmount > 0 && savedCategory && params.id && (
          <EntryResult
            key={params.t}
            kind={savedCategory.kind}
            amount={savedAmount}
            categoryName={savedCategory.name}
            month={month}
            totals={totals}
            opening={opening}
            partnerId={partnerId}
            names={names}
            entryId={params.id}
            from="home"
            view={view}
            countsFor={savedCategory.kind === "income" && savedEntry ? payMonth(savedEntry.occurred_on) : undefined}
            takenOut={!!savedEntry?.taken_out}
          />
        )}

        {usable.length === 0 ? (
          <Panel title="Accounts">
            <p className="text-muted">No accounts yet.</p>
            <Link href="/accounts?new=1" className="btn mt-3" data-sfx="page">
              Add an account
            </Link>
          </Panel>
        ) : (
          <section className="box glance p-0!" aria-label="Account">
            <ViewTabs tabs={tabs} month={month} />
            {views.map((v) => (
              <WhenView key={v.id} view={v.id}>
                <Glance
                  all={!v.account}
                  split={v.split}
                  savings={!!v.account?.is_savings}
                  opening={v.line.opening}
                  days={v.line.days}
                  span={daysIn(month)}
                  figures={v.figures}
                  went={v.went}
                />
              </WhenView>
            ))}
          </section>
        )}
        <div className="home-side">
          {/* The everyday jobs, one tap each. The log pop-ups start on the account being looked at. */}
          {/* The everyday jobs as a grid of icons, two rows of three. Battle is in the menu and, on phones, the tab bar. */}
          <nav className="window menu commands home-commands" aria-label="Shortcuts" data-menu>
            {QUICK.map((quick) => (
              <Popup key={quick.kind} label={<Shortcut icon={quick.icon} label={quick.label} />} title={quick.title} size="small" className="menu-item" closeOnSubmit>
                <QuickLog
                  key={params.t ?? "new"}
                  quick={quick}
                  categories={categories}
                  accounts={usable}
                  account={usable.find((a) => a.id === params.acct)?.id}
                  lastCategory={params.cat}
                  recent={recentCategories}
                  hints={hints}
                />
              </Popup>
            ))}
            {usable.length > 1 && (
              <Popup label={<Shortcut icon="move" label="Move" />} title="Move money" size="small" className="menu-item" closeOnSubmit>
                <MoveForm key={params.t ?? "new"} accounts={usable.map(({ id, name }) => ({ id, name }))} />
              </Popup>
            )}
            {views.map((v) => (
              <WhenView key={v.id} view={v.id}>
                <Popup
                  label={<Shortcut icon="recent" label="Recent" />}
                  title={v.account ? `${v.account.name}: latest` : "Latest entries"}
                  className="menu-item"
                  footer={
                    <Link href={`/log?m=${month}`} className="btn" data-sfx="page">
                      See all
                    </Link>
                  }
                >
                  {v.recent.length === 0 ? <p className="text-muted">Nothing logged this month.</p> : <EntryList entries={v.recent.slice(0, 8)} />}
                </Popup>
              </WhenView>
            ))}
            <ViewCheckLink />
          </nav>
          {/* Wide windows only: the latest entries, which phones open from Recent. The
              panel ends where the scene does and the month's entries scroll inside it. */}
          {views.map((v) => (
            <WhenView key={v.id} view={v.id}>
              <Panel
                title={v.account ? `${v.account.name}: latest` : "Latest entries"}
                className="wide-only home-latest"
                aside={
                  <Link href={`/log?m=${month}`} className="underline" data-sfx="page">
                    See all
                  </Link>
                }
              >
                <Scroll className="home-latest-list" label="Latest entries">
                  {v.recent.length === 0 ? <p className="text-muted">Nothing logged this month.</p> : <EntryList entries={v.recent} />}
                </Scroll>
              </Panel>
            </WhenView>
          ))}
        </div>
        <SceneBox
          startFolded={options.scene === "compact"}
          scene={
            <Scene>
              <img src={sprite.trainer(trainerId)} alt="" className="pixel sprite scene-trainer" />
              <Sky weather={weather} />
              <TeamWalkers team={team.filter((dex) => dex !== partner.dex)} />
              <Wander key={params.t ?? "idle"} dex={partner.dex} resting={mood === "fainted"} react={justSaved}>
                <PartnerSprite dex={partner.dex} name={partner.name} mood={mood} shiny={shiny} />
              </Wander>
              <WildPokemon balls={Math.max(0, player.entries - caught.length)} caught={caught} names={names} />
              {statusBox}
            </Scene>
          }
          strip={
            <Scene strip>
              <Sky weather={weather} />
              <img src={sprite.icon(peeking)} alt="" className="pixel strip-wild" />
              <img src={sprite.trainer(trainerId)} alt="" className="pixel strip-trainer" />
              <div className="strip-partner" data-mood={mood}>
                <PartnerSprite dex={partner.dex} name={partner.name} mood={mood} shiny={shiny} card />
              </div>
              {statusBox}
            </Scene>
          }
          status={
            <div className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-x-2 gap-y-2">
              <p className="col-span-3 flex items-center justify-between gap-2 font-display text-[0.65rem] leading-relaxed">
                <span className="flex items-center gap-2">
                  {partner.name}
                  {shiny && <span className="star" title="Shiny" />}
                </span>
                <span>Lv {player.level}</span>
              </p>
              <span className="font-display text-[0.6rem] text-gold">HP</span>
              <Bar ratio={hp} tone={hpTone(hp)} label="Share of this month's pay left" />
              <span className="text-muted">
                {money(Math.max(0, summary.remaining))} / {money(summary.income)}
              </span>
            </div>
          }
          message={<Typewriter lines={lines} plain />}
          xp={
            <>
              <span className="font-display text-[0.6rem] text-blue">XP</span>
              <Bar ratio={player.xpIntoLevel / player.xpForNext} tone="blue" label="Progress to next level" />
              <span className="text-muted">
                {player.xpIntoLevel} / {player.xpForNext}
              </span>
            </>
          }
        />
      </div>
      </AccountViews>
    </>
  );
}

/** The form in a quick-log pop-up: an amount, a category, what it was for and an account. */
function QuickLog({
  quick,
  categories,
  accounts,
  account,
  lastCategory,
  recent,
  hints,
}: {
  quick: (typeof QUICK)[number];
  categories: Category[];
  accounts: Account[];
  /** The account to start on when Home is looking at every account together. */
  account?: string;
  /** The category of the entry logged last, which the form opens on if it is of this kind. */
  lastCategory?: string;
  /** Categories of the latest entries, newest first: the form starts on the latest of this kind. */
  recent: string[];
  /** Notes used before, for the "What for" suggestions. */
  hints: { note: string; category_id: string }[];
}) {
  const choices = categories.filter((c) => c.kind === quick.kind && !c.archived_at);
  const startOn = startCategory(choices, lastCategory, recent);
  const offered = new Set(choices.map((c) => c.id));
  const noteHints = hints.filter((h) => offered.has(h.category_id)).map((h) => ({ ...h, kind: quick.kind }));
  return (
    <form action={addTransaction} className="popup-form">
      <input type="hidden" name="from" value="home" />
      <ViewField name="a" />
      <input type="hidden" name="kind" value={quick.kind} />
      <label>
        How much?
        <input name="amount" inputMode="decimal" autoComplete="off" required autoFocus data-autofocus placeholder="₱" className="field" />
      </label>
      <CategoryPicker name="category_id" choices={choices} picked={startOn} label="Category" />
      {/* Savings go in, or come back out of the account they are kept in. Moving them elsewhere is on the full form. */}
      {quick.kind === "saving" && (
        <fieldset>
          <legend>Which way?</legend>
          <div className="flex flex-wrap">
            <label className="chip">
              <input type="radio" name="direction" value="in" defaultChecked />
              Put in
            </label>
            <label className="chip">
              <input type="radio" name="direction" value="out" />
              Take out
            </label>
          </div>
        </fieldset>
      )}
      <label>
        What for?
        <NoteField hints={noteHints} />
      </label>
      {accounts.length > 0 && (
        <fieldset>
          <legend>{quick.account}</legend>
          <ViewAccountChips accounts={accounts.map(({ id, name }) => ({ id, name }))} preferred={account} />
        </fieldset>
      )}
      <details>
        <summary className="cursor-pointer text-muted">Date: today</summary>
        <div className="quick-more">
          <input name="occurred_on" type="date" defaultValue={today()} max={today()} aria-label="Date" className="field" />
        </div>
      </details>
      <div className="popup-actions">
        <Link href={`/log?kind=${quick.kind}`} className="btn lead" data-sfx="page">
          Full form
        </Link>
        <SubmitButton className="btn btn-primary" sfx="none">
          Log it
        </SubmitButton>
      </div>
    </form>
  );
}

/** A shortcut's face on Home: its icon over its name. */
function Shortcut({ icon, label }: { icon: IconName; label: string }) {
  return (
    <>
      <Icon name={icon} size={24} />
      <span>{label}</span>
    </>
  );
}
