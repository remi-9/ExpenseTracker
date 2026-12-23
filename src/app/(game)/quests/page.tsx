/* eslint-disable @next/next/no-img-element -- tiny remote pixel sprites */
import { PartnerSprite } from "@/components/partner";
import { Chest, Icon, Shield, type IconName } from "@/components/sprite";
import { Bar, CategoryIcon, MonthPicker, Panel } from "@/components/ui";
import {
  getAccounts,
  getBillPayments,
  getBills,
  getCaught,
  getCategories,
  getMonthTotals,
  getPartnerId,
  getPokemonNames,
  getRunHistory,
  getTrainerId,
  getTransactions,
  getTransactionsFrom,
} from "@/lib/data";
import { money, monthLabel, parseMonth, shiftMonth, today } from "@/lib/format";
import {
  BADGES,
  bestMonth,
  dayStreak,
  getChallenges,
  getPlayer,
  getQuests,
  isShiny,
  monthsLogged,
  nextBadges,
  REGIONS,
  starsFor,
  summarizeMonth,
  type Challenge,
} from "@/lib/game";
import { careerOf } from "@/lib/run";
import { billsFor, openingTotal } from "@/lib/money";

/** The icon beside each monthly challenge. */
const CHALLENGE_ICON: Record<Challenge["id"], IconName> = { bills: "pc", days: "log", less: "stats" };
import { partnerAt, sprite, TRAINERS } from "@/lib/partners";

export default async function QuestsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const month = parseMonth((await searchParams).m);
  // The streak looks back a hundred days: far enough to be proud of, and one request.
  const [y, mo, d] = today().split("-").map(Number);
  const streakFrom = new Date(Date.UTC(y, mo - 1, d - 100)).toISOString().slice(0, 10);
  const [categories, totals, partnerId, trainerId, names, caught, accounts, bills, payments, entries, recent, history] = await Promise.all([
    getCategories(),
    getMonthTotals(),
    getPartnerId(),
    getTrainerId(),
    getPokemonNames(),
    getCaught(),
    getAccounts(),
    getBills(),
    getBillPayments(month),
    getTransactions(month),
    getTransactionsFrom(streakFrom),
    getRunHistory(),
  ]);
  const player = getPlayer(totals);
  const partner = partnerAt(partnerId, player.level, names);
  const trainer = TRAINERS.find((t) => t.id === trainerId)!;

  const quests = getQuests(categories, totals, month);
  const summary = summarizeMonth(totals, month);
  const shiny = isShiny(quests, summary);
  const challenges = getChallenges({
    bills: billsFor(month, bills, payments, today()),
    loggedDays: new Set(entries.map((e) => e.occurred_on)).size,
    spent: summary.expense,
    lastSpent: summarizeMonth(totals, shiftMonth(month, -1)).expense,
    finished: month < parseMonth(),
  });
  const figure = (c: Challenge, n: number) => (c.money ? money(n) : String(n));
  const badgeInput = { player, totals, categories, caught: caught.length };
  const badges = BADGES.map((b) => ({ ...b, has: b.earned(badgeInput) }));
  const earned = badges.filter((b) => b.has).length;
  const upcoming = nextBadges(badgeInput, 4);
  const career = careerOf(history);
  const stars = starsFor({ badges: earned, caught: caught.length, months: monthsLogged(totals), clears: career.clears });
  const starCount = stars.filter((s) => s.earned).length;
  const nextStar = stars.find((s) => !s.earned);
  const streak = dayStreak(new Set(recent.map((e) => e.occurred_on)), today());
  const best = bestMonth(totals, parseMonth());
  const amount = (b: (typeof upcoming)[number], n: number) => (b.badge.how.includes("₱") ? money(n) : String(n));

  // Trainer card facts. "Money" is everything you hold as of the current month.
  const balance = summarizeMonth(totals, parseMonth(), openingTotal(accounts)).balance;
  const firstMonth = totals.map((t) => t.month).sort()[0];
  const facts: [string, string][] = [
    ["Name", trainer.name],
    ["Rank", `Lv ${player.level} ${player.rank}`],
    ["Money", money(balance)],
    ["Pokédex", String(caught.length)],
    ["Saved", money(player.saved)],
    ["Entries", String(player.entries)],
  ];
  if (firstMonth) facts.push(["Since", monthLabel(firstMonth.slice(0, 7))]);

  return (
    <>
      <MonthPicker month={month} path="/quests" />

      {/* Wide windows: the trainer card beside the month's quests, ending on one line. */}
      <div className="trainer-grid">
        <section className="box trainer-card p-0!" data-stars={starCount} aria-label="Trainer card">
          <header className="card-head">
            <h1>Trainer card</h1>
            <span className="card-stars" title={nextStar ? `Next star: ${nextStar.how}` : "Every star earned"}>
              {stars.map((s) => (
                <span key={s.id} className={s.earned ? "on" : ""} role="img" aria-label={`${s.how}: ${s.earned ? "earned" : "not yet"}`}>
                  ★
                </span>
              ))}
            </span>
          </header>
          <div className="card-body">
            <div className="card-portrait">
              <img src={sprite.trainer(trainer.id)} alt="" className="pixel sprite-card" />
              {partner && <PartnerSprite dex={partner.dex} name={partner.name} shiny={shiny} card />}
            </div>
            <dl className="card-facts">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="card-xp">
            <span>Lv {player.level}</span>
            <Bar ratio={player.xpIntoLevel / player.xpForNext} tone="blue" label="Progress to next level" />
            <span>
              {player.xpForNext - player.xpIntoLevel} XP to Lv {player.level + 1}
            </span>
          </div>
          {/* The badge case along the bottom of the card: one row for each region. */}
          <ul className="badge-case" aria-label={`${earned} of ${badges.length} badges`}>
            {badges.map((b) => (
              <li key={b.id} title={b.has ? b.name : `${b.name}: ${b.how}`}>
                <img src={sprite.badge(b.sprite)} alt={b.has ? b.name : `${b.name}, not earned`} className={b.has ? "" : "unearned"} />
              </li>
            ))}
          </ul>
          <p className="card-foot">
            {earned} of {badges.length} badges.{" "}
            {partner?.nextName
              ? `${partner.name} evolves into ${partner.nextName} at Lv ${partner.evolvesAt}.`
              : nextStar
                ? `Next star: ${nextStar.how.toLowerCase()}.`
                : "Every star earned."}
          </p>
        </section>

        <Panel title="Quests this month" aside={shiny ? <span><span className="star" />Shiny month</span> : undefined}>
          <ul className="flex flex-col gap-3">
            {quests.map(({ category: c, done, target, saving, complete }) => (
              <li key={c.id} className="flex items-center gap-3">
                {saving ? <Chest open={complete} /> : <Shield broken={!complete} />}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <CategoryIcon icon={c.icon} />
                      {saving ? `Set aside ${money(target)} in ${c.name}` : `Keep ${c.name} under ${money(target)}`}
                    </span>
                    <span className={`shrink-0 ${complete ? "text-green" : saving ? "text-muted" : "text-red"}`}>
                      {saving && complete ? "Complete!" : `${money(done)} / ${money(target)}`}
                    </span>
                  </div>
                  <Bar ratio={done / target} tone={saving ? "gold" : done > target ? "red" : "green"} label={`${c.name} progress`} />
                </div>
              </li>
            ))}
            {challenges.map((c) => (
              <li key={c.id} className="flex items-center gap-3">
                <span className={`quest-icon ${c.complete ? "done" : ""}`}>
                  <Icon name={CHALLENGE_ICON[c.id]} size={28} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex justify-between gap-3">
                    <span className="min-w-0">{c.title}</span>
                    <span
                      className={`shrink-0 ${c.complete ? "text-green" : c.lowerIsBetter && c.done > c.target ? "text-red" : "text-muted"}`}
                    >
                      {c.complete ? "Complete!" : `${figure(c, c.done)} / ${figure(c, c.target)}${c.status ? ` · ${c.status}` : ""}`}
                    </span>
                  </div>
                  <Bar
                    ratio={c.done / c.target}
                    tone={c.lowerIsBetter ? (c.done > c.target ? "red" : "green") : c.complete ? "gold" : "blue"}
                    label={`${c.title}: progress`}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-muted">
            {quests.length === 0
              ? "Give a category a monthly target in Setup for a budget or savings quest. Finish those and your partner turns shiny."
              : shiny
                ? "Every budget and savings quest is done: your partner is shining."
                : "Finish every budget and savings quest and your partner turns shiny."}
          </p>
        </Panel>
      </div>

      {/* The long view: what does not reset with the month. */}
      <section className="box hud" aria-label="Career">
        <div>
          <span className="text-muted">Logging streak</span>
          <strong>
            {streak.days} {streak.days === 1 ? "day" : "days"}
          </strong>
          <span className="text-muted">{streak.todayDone ? "today is logged" : streak.days > 0 ? "log today to keep it" : "log today to start one"}</span>
        </div>
        <div>
          <span className="text-muted">Best month</span>
          <strong>{best ? money(best.left) : "None yet"}</strong>
          <span className="text-muted">{best ? `left over in ${monthLabel(best.month)}` : "no finished months"}</span>
        </div>
        <div>
          <span className="text-muted">Expedition</span>
          <strong>{career.runs > 0 ? `Floor ${career.best}` : "Not tried"}</strong>
          <span className="text-muted">
            {career.runs > 0 ? `${career.runs} ${career.runs === 1 ? "run" : "runs"}, ${career.clears} won` : "start one on Battle"}
          </span>
        </div>
        <div>
          <span className="text-muted">Pokédex</span>
          <strong>{caught.length}</strong>
          <span className="text-muted">caught</span>
        </div>
      </section>

      <Panel
        title="Badges"
        className="badge-panel"
        aside={
          <span>
            {earned} / {badges.length}
          </span>
        }
      >
        {upcoming.length > 0 && (
          <section aria-label="Next badges">
            <h3 className="sub-head">Closest to earning</h3>
            <ul className="next-badges">
              {upcoming.map((b) => (
                <li key={b.badge.id}>
                  <img src={sprite.badge(b.badge.sprite)} alt="" width={40} height={40} className="unearned" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex justify-between gap-3">
                      <span className="min-w-0">{b.badge.how}</span>
                      {b.target > 1 && (
                        <span className="shrink-0 text-muted">
                          {amount(b, Math.min(b.done, b.target))} / {amount(b, b.target)}
                        </span>
                      )}
                    </div>
                    <Bar ratio={b.ratio} tone="gold" label={`${b.badge.name}: progress`} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* One region at a time, chosen without a trip to the server. */}
        <div className="region-tabs">
          <div className="flex flex-wrap items-center" role="radiogroup" aria-label="Region">
            {REGIONS.map((region, i) => (
              <label key={region} className="chip">
                <input type="radio" name="region" value={region} defaultChecked={i === Math.min(REGIONS.length - 1, Math.floor(earned / 8))} />
                {region}
                <small className="ml-1 opacity-70">
                  {badges.filter((b) => b.region === region && b.has).length}/8
                </small>
              </label>
            ))}
          </div>
          {REGIONS.map((region) => (
            <ul key={region} className="badge-grid grid grid-cols-2 sm:grid-cols-4" data-region={region}>
              {badges
                .filter((b) => b.region === region)
                .map((b) => (
                  <li key={b.id} className={`medal ${b.has ? "" : "locked"}`}>
                    <img src={sprite.badge(b.sprite)} alt="" width={48} height={48} />
                    <span className="font-display text-[0.6rem] leading-relaxed">{b.name}</span>
                    <span className="leading-tight text-muted">{b.has ? "Earned" : b.how}</span>
                  </li>
                ))}
            </ul>
          ))}
        </div>
      </Panel>
    </>
  );
}
