# Changelog

Versions are `major.minor.patch`. A round of new features raises the minor number,
a fix raises the patch. The number lives in `package.json` and each release is
tagged `vX.Y.Z`.

## 1.5.1 (2026-12-23)

- Lists that scroll inside their box have a scrollbar drawn in the app's
  style: a framed track, a bevelled thumb and an arrow cap at each end. Drag
  the thumb, click the track or the caps; the wheel, touch and keys work as
  before.
- Poké Mart: Left of this month's pay reads Left from pay and stays on one
  line, and the amount box and its Pay button have a gap between them.
- No database change.

## 1.5.0 (2026-12-23)

- Poké Mart: the box beside the entry form is now This month in four lines,
  ending in what is free after bills. Bills scroll in their own box with the
  unpaid ones first, and Today is a box under the form.
- Bill's PC: one list with where each bill stands this month, beside the
  picked bill in an equal box.
- Pokégear: a Show picker narrows it to one category, with its total, average
  a month and entries over 6 months, this year or all time, a chart month by
  month and the entries behind it. The Bag and Bill's PC link to it. The
  whole-month view sits in even columns.
- Trainer: the card earns a star for each of five milestones and changes
  colour with them. A career strip shows the logging streak, best month,
  expedition record and Pokédex. Badges lead with the four closest to being
  earned and show one region at a time.
- Home scene: the sky follows the hour, and it rains when a fifth of the pay
  or less is left and storms once the month is overspent. The partner walks
  about, reacts to an entry just saved and comes over for treats. Team
  members stroll past. A wild Pokémon can be caught with a ball thrown from
  Home, three times in ten, or battled as before.
- Battle: six areas have weather. Gyms give up one of eight relics that last
  the run. Beating the champion opens five conditions that add heat to later
  runs. A daily expedition is one route a day with one try. Finished quests
  send team upgrades along, and going over a budget shapes the ace trainers'
  teams. Ten odd stops instead of four. The start screen shows the daily,
  conditions, supplies, team and record.
- Database change: run `supabase/migrations/0006_expedition_heat.sql`.

## 1.4.2 (2026-12-03)

- Pay that comes twice a month: make one bill for each pay day in the same
  category, such as the 15th and the 31st. An entry logged with Earned pays
  the one for the same amount, else the one falling due nearest its date.
  The same goes for any bills that share a category.
- The result after saving an entry fades out about eight seconds after its
  text finishes. It stays while the pointer is over it or keyboard focus is
  in it, so Edit and Undo are still there when wanted.
- No database change.

## 1.4.1 (2026-12-03)

- Pay or spending logged in a bill's category now marks that bill paid,
  whether it came from Earned, Spent or a statement import. Before, only
  the Log or Pay button beside the bill did. Entries already logged count
  too. A category shared by two bills still needs the button.
- Bills for income no longer go overdue or late. Until the money is in
  they read Expected (or Not in yet once the day has passed), they stay
  out of the Bills due line on Home and the Amulet Coin, and then they
  read Received.
- No database change.

## 1.4.0 (2026-11-29)

- Savings show inside each account. Home and the Pokemon screen lead with the
  balance, with one bar split into what is free to spend and what is saved.
  Saved is every savings entry kept in the account, across all months.
- Savings can come back out: the savings forms ask Put in or Take out, up to
  what is saved in that account. A take-out counts against its month.
- An account can be marked as a savings account: all of it counts as saved.
- Home has a Saved shortcut, and its shortcuts are six icon tiles. Battle
  moved to the menu and the phone tab bar.
- Home's account card reads top to bottom: balance, this month, then the
  day by day graph and where the money went.
- Much faster to move around. Account tabs, picking an account or a bill,
  the pop-ups and Log's filters and pages answer in the browser without a trip
  to the server. The main screens are fetched ahead, a visited screen is kept
  for a minute, the login is checked without asking Supabase each time, and
  sprites are kept by the browser.
- Importing an export brings back take-outs and savings moved between accounts.
- The screen name no longer slides in at the top left.
- Database change: run `supabase/migrations/0005_saved.sql`.

## 1.3.0 (2026-11-27)

- Music by the time of day: a route theme in the morning, a lo-fi cafe tune in
  the afternoon and a music box waltz at night, with the battle tune in fights.
  Tunes fade into each other and loop without a gap.
- Music and Effects each have a volume slider on Options. The clicks in the
  music and effects are gone.
- The town map is a town: streets, trees and a pond, with a building for each
  screen and your partner at the door of the one you are on. Arrow keys walk it.
- The start menu fits on screen without scrolling, on phones too.
- Pokemon (accounts): the picked account has its own panel with the month's
  figures, beside only its transfers. Archive asks first and offers Restore.
- Bill's PC shows the picked bill as facts beside what is due this month.
- Pokegear stacks its panels in two columns that leave no gap.
- Three monthly quests on the trainer card: pay every bill on time, log on 15
  days, spend less than last month.
- The Bag lists items with this month's totals beside the picked item.
- Home's latest entries end where the scene ends and scroll inside.
- No database change.

## 1.2.0 (2026-11-23)

- A pixel coin is the app's mark: browser tab, phone home screen and header.
- A Home button in the header, and room between the header buttons.
- Spent and Earned ask How much, Category, What for and the account. The
  category opens as a grid in a pop-up, on Home, Log and the bill form, and
  starts on the one used last. What for suggests past notes and their category.
- Undo and Toss keep the entry or transfer for 30 days. Restore it from the
  message, or from Tossed lately on Log. A tossed entry counts in no total.
- New menu music.
- Wide windows use the room: a wider page, two columns on most screens and more
  space around windows and buttons. Cut-off names and notes now wrap.
- Fixes: the amount field takes the cursor every time a pop-up opens, and arrow
  keys move the cursor in text fields.
- Needs `supabase/migrations/0004_tossed.sql` on the database.

## 1.1.0 (2026-11-20)

- Home opens on one account: balance, spent and saved for the month, a daily
  balance line and where the spending went. One tab per account, plus All.
- Spent, Earned and Move open as pop-ups on Home.
- Income dated from the 25th counts as pay for the next month.
- The scene is compact by default and still animated.
- Sign in with a password; the emailed link stays as a fallback.
- Hosting config for Vercel: region and security headers.

## 1.0.0

- Everything before 1.1: logging, accounts, bills, statement import, charts,
  battles, the expedition and the game-style menus and pop-ups.
