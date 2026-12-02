<p align="center"><img src="public/logo-mark.svg" width="96" alt="EDGEFORGE logo" /></p>

# EDGEFORGE — Master your edge.

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/JBWeb1/EDGEFORGE?quickstart=1)

**Trading intelligence platform.** EDGEFORGE starts with the part everything else depends on: an accurate trade journal and analytics engine. AI coaching, backtesting and broker sync come later, built on top of numbers you can trust.

> "EDGEFORGE" is a working name. Trademark and domain availability have not been checked.

## What's built (Phase 1: core journal)

| Area | Status |
| --- | --- |
| Accounts & authentication (email/password, per-user data isolation) | ✅ |
| Trading accounts with currency and starting balance | ✅ |
| Manual trade journal: entry/exit, stop, target, fees, multiplier, setup, strategy, emotion, rule adherence, confidence, notes, screenshot link | ✅ |
| Automatic per-trade results: gross/net P&L, initial risk, R multiple, planned reward:risk, holding time | ✅ |
| CSV import with preview, row-level validation, broker column aliases and duplicate detection | ✅ |
| Dashboard: net P&L, win rate, profit factor, max drawdown, expectancy, payoff ratio, average R, streaks, equity curve, daily P&L | ✅ |
| Strategy breakdowns by setup, instrument, weekday, rule discipline and emotional state | ✅ |
| Rule-based insights, each showing the data behind it | ✅ |
| Time-zone setting: trading days, calendar, rules, weekday/hour stats and CSV imports follow your local time | ✅ |
| P&L calendar with daily and weekly totals | ✅ |
| Risk rules per account (daily loss limit, max trades per day, max risk per trade) with automatic breach detection, a live "today" guardrail and the cost of rule-breaking | ✅ |
| Position-size calculator (risk % or amount, lot step, multiplier, target) | ✅ |
| Journal search and filters (setup, outcome, dates), filtered stats, pagination | ✅ |
| CSV export (re-importable, with calculated columns) | ✅ |
| **AI trading coach** (Claude): answers questions about your own journal, cites the trades behind each claim, daily question limit | ✅ |
| Daily journal: pre-market plan, post-session review and mood per trading day, linked from the calendar | ✅ |
| Trade tags with filters, per-tag statistics, and CSV import/export | ✅ |
| **Daily workflow**: *Start my day* (limits, pre-market plan, review backlog), *Day view* (every trading day with intraday P&L, stats, journal and review status), and a *Review queue* that walks through unreviewed trades one at a time | ✅ |
| **Edge Score**: one 0–100 trading-health score from six metrics, with every scale shown | ✅ |
| Simplified navigation: grouped sidebar with icons, *Add trade* / *Import* buttons and a review badge; getting-started checklist for new users | ✅ |
| **Playbooks**: strategies written as checklists; trades graded A–D by rules met; performance per playbook and grade | ✅ |
| **MAE / MFE**: worst and best price while open, exit efficiency, open profit left on the table, losers that were +1R first | ✅ |
| Holding-time analysis: results by time in trade, average hold of winners vs losers | ✅ |
| Bulk editing in the journal: tag, set playbook or setup, or delete many trades at once | ✅ |
| Monte Carlo simulator: range of outcomes, drawdown and losing-streak odds from your own results | ✅ |
| Self-updating: new-version banner, live data sync across tabs and devices, live prices on open trades, automated dependency updates | ✅ |
| AI coach, backtesting & replay, broker API sync, subscriptions | Planned (phases 3–5) |

## How the numbers are calculated

All money math uses decimal arithmetic (`decimal.js`), not floating point. The engine is in [`src/lib/analytics`](src/lib/analytics) and covered by tests.

- **Gross P&L** = (exit − entry) × quantity × multiplier, sign reversed for shorts.
- **Net P&L** = gross P&L − fees. Every statistic uses net P&L.
- **Initial risk** = |entry − stop| × quantity × multiplier. **R multiple** = net P&L ÷ initial risk (only for trades with a stop).
- **Win rate** = winning trades ÷ all closed trades (breakevens count as non-wins).
- **Profit factor** = total winning P&L ÷ |total losing P&L|. Shown as "—" when there are no losses.
- **Expectancy** = average net P&L per closed trade.
- **Max drawdown** = largest peak-to-trough fall of the equity curve, starting from the account's starting balance. The percentage is relative to the peak.
- **Date ranges**: the curve starts at the balance on the range's first day (starting balance plus everything realised before it).
- Open trades (no exit) are listed in the journal but excluded from statistics.
- Statistics never mix currencies. "All accounts" only appears when every account uses the same currency.
- Trading days, the calendar, risk rules and weekday/hour breakdowns use the time zone in **Settings** (UTC by default). Individual timestamps are shown in each viewer's device time zone.
- **Risk rules** are checked per account: *max risk* compares each trade's initial risk with the limit; *max trades* flags every trade beyond the limit on a trading day (by entry time); *daily loss* flags trades opened after that day's realised net P&L reached the limit.
- **MAE / MFE** are measured from the entry: in money (× quantity × multiplier) and in R (÷ distance to the stop). **Exit efficiency** = realised price move ÷ best available move, averaged over winning trades only. **Left on the table** = best open profit − profit banked (a loss counts as zero banked).
- **Edge Score** = average of six metrics, each scaled 0–100 between a weak and a strong value: win rate (30%→70%), profit factor (0.8→2.5), average win ÷ average loss (0.5→2.5), max drawdown % (30%→5%, needs a starting balance), recovery factor = net profit ÷ max drawdown (0→5), and share of green days (30%→70%). Needs 10+ closed trades and at least three metrics with data. The ranges are EDGEFORGE's rules of thumb, not an industry benchmark.
- **Reviewed**: a trade is reviewed once saved from the review queue or marked on its page; the review queue lists closed trades not yet reviewed, oldest first.
- **Grades**: A = every playbook rule met, B ≥ 75%, C ≥ 50%, D below. Editing a rule's wording un-ticks it on past trades; reordering keeps the ticks.
- **Position size** = risk budget ÷ (|entry − stop| × multiplier), rounded *down* to the size step, so the loss at the stop never exceeds the budget (fees and slippage excluded).
- Insights only use groups with at least 5 closed trades, and present correlations, not diagnoses.

## AI trading coach

The coach (`/coach`) sends Claude (`claude-opus-5-5`) a compact JSON "data pack" built from the user's own journal: per-account statistics, breakdowns, risk-rule breaches, the last 30 daily journal entries, and up to the 300 most recent trades, each with a short reference (`T1` = most recent). The system prompt ([`src/lib/coach/prompt.ts`](src/lib/coach/prompt.ts)) requires every claim to come from that data, citations like `[T12]` (rendered as links to the trade), honesty about small samples, correlations rather than diagnoses, and no market predictions or financial advice. Journal text is treated as data, not instructions.

- Answers stream to the browser. Prompt caching keeps follow-up questions cheap. Effort is set to `medium`.
- Server-side refusal fallback (`fallbacks: "default"`) is enabled, so a safety decline is retried on Anthropic's recommended fallback model.
- Each user gets `COACH_DAILY_LIMIT` questions per trading day (default 30). Failed requests don't count.
- Set `ANTHROPIC_API_KEY` to enable it; without a key the page explains how.

## Self-updating

EDGEFORGE keeps itself current in four ways:

| What | How it works |
| --- | --- |
| **New versions** | Each build has an id (from `APP_BUILD_ID`, the git commit, or the package version). Open tabs check `/api/version` every 5 minutes and when you return to the tab. If a newer build is live they show *"A new version of EDGEFORGE is available"* with a Reload button. Next.js `deploymentId` also makes an outdated tab hard-reload on its next navigation instead of erroring. |
| **Live data** | Every change to accounts, trades or imports bumps a per-user version (`sync_state` table). Pages poll `/api/sync` every 15 seconds while visible and re-render when it moves, so a trade logged on your phone appears on your laptop. Tabs in the same browser update immediately. Forms you're typing in are never refreshed under you. |
| **Live prices** | Open trades on the dashboard show the latest price and unrealised P&L (after fees), refreshed every 20 seconds. Crypto pairs (e.g. `BTCUSDT`) use Binance's public API, no key needed. Stocks and forex use [Finnhub](https://finnhub.io) when `FINNHUB_API_KEY` is set. Futures and other contracts (multiplier ≠ 1) are never priced by guessing a same-named ticker. Prices are cached for 15 seconds per server. |
| **Dependencies** | Dependabot opens grouped weekly pull requests for npm packages (monthly for GitHub Actions), only for releases that have been public for 14 days. CI runs migrations, lint, typecheck, tests and a production build on every pull request. |
| **Database** | `npm run vercel-build` (used automatically by Vercel) and `npm run start:migrate` apply pending migrations before the new version starts. |

## Inspiration

The daily workflow (a start-of-day routine, a day-by-day view and marking trades as reviewed) follows the patterns described in [TradeZella's help center](https://help.tradezella.com/en/articles/13863136-getting-started-with-tradezella); EDGEFORGE's screens, scoring and code are its own. Feature ideas were also benchmarked against open-source journals [TradeNote](https://github.com/Eleven-Trading/TradeNote) (GPL-3.0) and [Deltalytix](https://github.com/hugodemenez/deltalytix) (CC BY-NC 4.0): MFE tracking and grading trades against your strategy, holding-time stats and bulk editing. No code was copied from either project; EDGEFORGE's implementations are its own.

## Tech stack

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · PostgreSQL + Prisma 7 · Better Auth · TradingView Lightweight Charts · Zod · Papa Parse

UI primitives are small hand-written Tailwind components in [`src/components/ui.tsx`](src/components/ui.tsx) rather than shadcn/ui, to keep Phase 1 lean.

## Run it in your browser (no install)

1. Click **Open in GitHub Codespaces** above (or **Code → Codespaces → Create codespace** on GitHub).
2. Wait about two minutes while it installs, creates the database and loads demo data.
3. The app opens in a new browser tab. Sign in with **demo@edgeforge.local** / **edgeforge-demo**.

The codespace runs the full app with its own private PostgreSQL database ([`.devcontainer/`](.devcontainer)). Codespaces is free for a monthly allowance on personal GitHub accounts; stop the codespace when you're done. To reset the demo data, run `npm run seed:demo`.

## Getting started

Requirements: Node.js 20.9+ and PostgreSQL 14+.

```bash
npm install
cp .env.example .env          # set DATABASE_URL and BETTER_AUTH_SECRET
npm run db:migrate            # create the schema
npm run dev                   # http://localhost:3000
```

Sign up, add a trading account, then log trades or import [`samples/sample-trades.csv`](samples/sample-trades.csv). It contains fictional, illustrative trades. Download the import template from the Import page.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Develop / build / serve |
| `npm test` | Unit tests for the analytics engine and CSV importer |
| `npm run lint` · `npm run typecheck` | Static checks |
| `npm run db:migrate` · `db:deploy` · `db:generate` | Prisma migrations (dev / production) and client generation |
| `npm run sample:csv` | Regenerate the sample CSV |
| `npm run seed:demo` | Create or reset the demo account (demo@edgeforge.local / edgeforge-demo); refuses to run in production |
| `npm run start:migrate` · `npm run vercel-build` | Apply migrations, then start / build (for deploys) |

## Security

- Every query and mutation goes through `requireUser()` ([`src/lib/session.ts`](src/lib/session.ts)) and is scoped by the signed-in user's id. Server Actions re-check authorization themselves. The proxy redirect is only a convenience.
- Passwords are hashed by Better Auth. Sessions use HTTP-only cookies.
- EDGEFORGE never asks for broker credentials. Imports are files the user chooses to upload, validated row by row before anything is saved.
- `/api/prices` only looks up symbols from the user's own open trades, so it can't be used as an open market-data proxy.
- Before a commercial launch: add rate limiting in front of the auth endpoints, email verification, password reset, a Content Security Policy, and an external security review.

## Branch protection

`main` is the release branch and is protected by the GitHub ruleset in [`.github/rulesets/protect-main.json`](.github/rulesets/protect-main.json):

| Rule | Why |
| --- | --- |
| Changes only through a pull request | Every change is reviewable and has a record |
| CI (`check` job: migrations, lint, typecheck, tests, build) must pass, on a branch that is up to date with `main` | Nothing broken reaches `main`, including Dependabot updates |
| All review conversations resolved before merging | Review comments can't be silently ignored |
| Approvals dismissed when new commits are pushed | An approval always covers the final code |
| No force pushes, no deleting `main` | History can't be rewritten or lost |
| Squash or merge commits allowed | Keeps `main` readable |

Required approvals are set to 0 because a solo owner can't approve their own pull request. Raise it to 1 (and consider "Require review from Code Owners") once a second developer joins.

To apply it: **Settings → Rules → Rulesets → New ruleset → Import a ruleset**, and pick the JSON file.

## Project layout

```
prisma/                 schema and migrations
src/lib/analytics/      trade math, metrics, insights (+ tests)
src/lib/import/         CSV parsing and validation (+ tests)
src/lib/prices/         market-data routing, providers, caching (+ tests)
src/lib/coach/          AI coach prompt, data pack, response formatting (+ tests)
src/lib/data/           data access (always user-scoped)
src/app/(auth)/         sign in / sign up
src/app/(app)/          dashboard, journal, import, accounts
src/components/         UI primitives, charts, logo
```

## Roadmap

1. **Core journal** ✅ accounts, manual entry, CSV import, calculations, dashboard
2. **Analytics** ✅ time zone, calendar, risk rules, position sizing, filters, export · next: tags, screenshot uploads, custom date ranges, PDF reports
3. **Intelligence** ✅ AI coach, daily journal, tags, Monte Carlo · next: weekly AI review emails, playbooks with entry checklists
4. **Advanced tools** — backtesting and replay, broker and exchange integrations with reconciliation, mobile polish
5. **Commercial launch** — subscriptions (proposed Free / Pro R199 / Elite R399 / Team; prices to be tested), onboarding, security review, support

---

EDGEFORGE is a journaling and analytics tool, not financial advice.
