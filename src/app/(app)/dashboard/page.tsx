import type { Metadata } from "next";
import Link from "next/link";
import { DailyPnlChart, EquityChart } from "@/components/charts";
import { EdgeRadar } from "@/components/edge-radar";
import { prisma } from "@/lib/db";
import { LocalTime } from "@/components/local-time";
import { OpenPositions } from "@/components/open-positions";
import { ButtonLink, Card, CardTitle, EmptyState, PageHeader, Stat, cn } from "@/components/ui";
import type { Insight } from "@/lib/analytics/insights";
import type { BreakdownRow } from "@/lib/analytics/metrics";
import { RULE_LABELS } from "@/lib/analytics/rules";
import { getDashboardData, RANGES, type RangeKey } from "@/lib/data/dashboard";
import { formatDuration, money, percent, pnlClass, rMultiple, ratio } from "@/lib/format";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

function BreakdownTable({ title, rows, currency, note }: { title: string; rows: BreakdownRow[]; currency: string; note?: string }) {
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      {rows.length === 0 ? (
        <p className="text-sm text-navy-400">No closed trades in this period.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-sm">
            <thead className="whitespace-nowrap text-left text-xs uppercase tracking-wider text-navy-400">
              <tr>
                <th className="pb-2 font-medium" />
                <th className="w-10 pb-2 pl-2 text-right font-medium">#</th>
                <th className="w-14 pb-2 pl-2 text-right font-medium">Win</th>
                <th className="hidden w-24 pb-2 pl-2 text-right font-medium 2xl:table-cell">Avg</th>
                <th className="w-28 pb-2 pl-2 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-700/60">
              {rows.slice(0, 8).map((r) => (
                <tr key={r.key}>
                  <td className="truncate py-2 text-navy-200" title={r.key}>{r.key}</td>
                  <td className="num py-2 pl-2 text-right">{r.trades}</td>
                  <td className="num py-2 pl-2 text-right">{percent(r.winRate, 0)}</td>
                  <td className={cn("num hidden py-2 pl-2 text-right 2xl:table-cell", pnlClass(r.expectancy))}>{money(r.expectancy, currency, { signed: true })}</td>
                  <td className={cn("num whitespace-nowrap py-2 pl-2 text-right font-medium", pnlClass(r.netPnl))}>{money(r.netPnl, currency, { signed: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {note && <p className="mt-3 text-xs text-navy-400">{note}</p>}
    </Card>
  );
}

function InsightCard({ insight }: { insight: Insight }) {
  const accent = { positive: "border-l-profit", negative: "border-l-loss", neutral: "border-l-electric" }[insight.tone];
  return (
    <div className={cn("rounded-lg border border-navy-700 border-l-4 bg-navy-900/60 p-4", accent)}>
      <p className="font-medium text-white">{insight.title}</p>
      <p className="mt-1 text-sm text-navy-300">{insight.detail}</p>
      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-electric-soft">Show the data behind this</summary>
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-xs">
          {insight.evidence.map((e) => (
            <div key={e.label} className="contents">
              <dt className="text-navy-400">{e.label}</dt>
              <dd className="num text-right text-navy-200">{e.value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const sp = await searchParams;
  const range: RangeKey = typeof sp.range === "string" && sp.range in RANGES ? (sp.range as RangeKey) : "all";
  const accountId = typeof sp.account === "string" ? sp.account : undefined;
  const data = await getDashboardData(user.id, { accountId, range });

  if (data.kind === "no-accounts") {
    return (
      <EmptyState title="Set up your first trading account" action={<ButtonLink href="/accounts">Add account</ButtonLink>}>
        Your dashboard is calculated from your own trades. Add an account, then log or import trades to see your edge.
      </EmptyState>
    );
  }

  const { summary: s, currency } = data;
  // Getting-started checklist: shown until every step is done.
  const [tradeCount, playbookCount, reviewedCount, noteCount, ruleAccounts] = await Promise.all([
    prisma.trade.count({ where: { userId: user.id } }),
    prisma.playbook.count({ where: { userId: user.id } }),
    prisma.trade.count({ where: { userId: user.id, reviewedAt: { not: null } } }),
    prisma.dailyNote.count({ where: { userId: user.id } }),
    prisma.tradingAccount.count({ where: { userId: user.id, OR: [{ dailyLossLimit: { not: null } }, { maxTradesPerDay: { not: null } }, { maxRiskPerTrade: { not: null } }] } }),
  ]);
  const onboarding = [
    { done: true, label: "Create a trading account", href: "/accounts" },
    { done: tradeCount > 0, label: "Import or log your trades", href: "/import" },
    { done: ruleAccounts > 0, label: "Set your risk rules", href: "/accounts" },
    { done: playbookCount > 0, label: "Write a playbook", href: "/playbooks" },
    { done: reviewedCount > 0, label: "Review a trade", href: "/review" },
    { done: noteCount > 0, label: "Journal a trading day", href: "/start" },
  ];
  const onboardingDone = onboarding.filter((o) => o.done).length;
  const href = (patch: Record<string, string | null>) => {
    const q = new URLSearchParams();
    const next = { account: data.selectedAccountId, range, ...patch };
    if (next.account) q.set("account", next.account);
    if (next.range && next.range !== "all") q.set("range", next.range);
    const str = q.toString();
    return `/dashboard${str ? `?${str}` : ""}`;
  };
  const points = data.curve.map((p) => ({ date: p.date, equity: p.equity.toNumber(), pnl: p.pnl.toNumber(), trades: p.trades }));

  return (
    <>
      <PageHeader
        title="Account overview"
        description={`${data.selectedAccountId ? data.accounts.find((a) => a.id === data.selectedAccountId)!.name : "All accounts"} · ${currency} · ${RANGES[range].label}`}
        actions={<ButtonLink href="/trades/new">Log trade</ButtonLink>}
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-lg border border-navy-700 bg-navy-850 p-1">
          {data.canCombine && (
            <Link href={href({ account: null })} className={cn("rounded-md px-3 py-1.5 text-sm", !data.selectedAccountId ? "bg-electric text-white" : "text-navy-300 hover:text-white")}>
              All accounts
            </Link>
          )}
          {data.accounts.map((a) => (
            <Link key={a.id} href={href({ account: a.id })} className={cn("rounded-md px-3 py-1.5 text-sm", data.selectedAccountId === a.id ? "bg-electric text-white" : "text-navy-300 hover:text-white")}>
              {a.name}
            </Link>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg border border-navy-700 bg-navy-850 p-1">
          {(Object.keys(RANGES) as RangeKey[]).map((k) => (
            <Link key={k} href={href({ range: k })} className={cn("rounded-md px-3 py-1.5 text-sm", range === k ? "bg-navy-600 text-white" : "text-navy-300 hover:text-white")}>
              {RANGES[k].label}
            </Link>
          ))}
        </div>
      </div>
      {!data.canCombine && (
        <p className="mb-4 text-xs text-navy-400">Your accounts use different currencies, so statistics are shown one account at a time.</p>
      )}

      {onboardingDone < onboarding.length && (
        <Card className="mb-6 border-electric/40">
          <CardTitle action={<span className="num text-xs text-navy-400">{onboardingDone} of {onboarding.length} done</span>}>Get set up</CardTitle>
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-navy-700" role="progressbar" aria-valuemin={0} aria-valuemax={onboarding.length} aria-valuenow={onboardingDone} aria-label="Setup progress">
            <div className="h-full rounded-full brand-gradient" style={{ width: `${(onboardingDone / onboarding.length) * 100}%` }} />
          </div>
          <ol className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {onboarding.map((o) => (
              <li key={o.label}>
                <Link href={o.href} className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-navy-800", o.done ? "text-navy-400 line-through" : "text-white")}>
                  <span aria-hidden className={cn("flex h-5 w-5 items-center justify-center rounded-full text-[11px]", o.done ? "bg-profit text-navy-950" : "border border-navy-500")}>{o.done ? "✓" : ""}</span>
                  {o.label}
                  <span className="sr-only">{o.done ? " (done)" : " (to do)"}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {data.guardrails.length > 0 && (
        <div className="mb-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {data.guardrails.map((g) => {
            const stop = g.lossLimitHit || g.tradesLimitHit;
            return (
              <div
                key={g.accountName}
                role="status"
                className={cn(
                  "rounded-xl border p-4",
                  stop ? "border-loss/50 bg-loss/10" : "border-navy-700 bg-navy-850/80",
                )}
              >
                <p className="text-xs font-medium uppercase tracking-wider text-navy-400">Today · {g.accountName}</p>
                <p className={cn("mt-1 font-semibold", stop ? "text-loss" : "text-white")}>
                  {g.lossLimitHit
                    ? "⛔ Daily loss limit reached — stop trading for today"
                    : g.tradesLimitHit
                      ? "⛔ Max trades for today reached"
                      : "✓ Within your daily rules"}
                </p>
                <p className="num mt-1 text-sm text-navy-300">
                  Realised <span className={pnlClass(g.realised)}>{money(g.realised, g.currency, { signed: true })}</span>
                  {g.lossRemaining && <> · {money(g.lossRemaining, g.currency)} left before limit</>}
                  {g.maxTradesPerDay && <> · {g.tradesToday}/{g.maxTradesPerDay} trades</>}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {data.openPositions.length > 0 && (
        <div className="mb-6">
          <OpenPositions positions={data.openPositions} currency={currency} />
        </div>
      )}

      {s.closedTrades === 0 ? (
        <EmptyState
          title="No closed trades in this period"
          action={<div className="flex gap-2"><ButtonLink href="/trades/new">Log a trade</ButtonLink><ButtonLink href="/import" variant="secondary">Import CSV</ButtonLink></div>}
        >
          {data.openTrades > 0 ? `You have ${data.openTrades} open trade${data.openTrades === 1 ? "" : "s"}. ` : ""}
          Statistics appear once trades have an exit price and time.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Net P&L" value={money(s.netPnl, currency, { signed: true })} valueClass={pnlClass(s.netPnl)} hint={s.returnPct !== null ? `${s.returnPct >= 0 ? "+" : ""}${percent(s.returnPct)} return · after ${money(s.totalFees, currency)} fees` : `after ${money(s.totalFees, currency)} fees`} />
            <Stat label="Win rate" value={percent(s.winRate)} hint={`${s.wins}W · ${s.losses}L · ${s.breakevens} BE of ${s.closedTrades} closed`} />
            <Stat label="Profit factor" value={s.profitFactor === null ? "—" : ratio(s.profitFactor)} hint={s.profitFactor === null ? "No losing trades yet" : "Gross profit ÷ gross loss"} />
            <Stat label="Max drawdown" value={s.maxDrawdownPct !== null ? percent(s.maxDrawdownPct) : money(s.maxDrawdown, currency)} hint={s.maxDrawdownPct !== null ? `${money(s.maxDrawdown, currency)} peak to trough` : "Set a starting balance for %"} />
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Expectancy" value={money(s.expectancy, currency, { signed: true })} valueClass={pnlClass(s.expectancy)} hint="Average net P&L per trade" />
            <Stat label="Avg win / avg loss" value={s.payoffRatio === null ? "—" : ratio(s.payoffRatio)} hint={`${money(s.averageWin, currency)} / ${money(s.averageLoss, currency)}`} />
            <Stat label="Average R" value={rMultiple(s.averageR)} valueClass={pnlClass(s.averageR)} hint={`${s.tradesWithR} of ${s.closedTrades} trades had a stop`} />
            <Stat label="Planned R:R" value={s.averagePlannedRewardRisk === null ? "—" : `${ratio(s.averagePlannedRewardRisk)} : 1`} hint={`Streaks: ${s.longestWinStreak} wins · ${s.longestLossStreak} losses`} />
          </div>

          <Card>
            <CardTitle action={<span className="text-xs text-navy-400">A quick health check, not a benchmark</span>}>Edge Score</CardTitle>
            <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
              <div className="flex flex-col items-center gap-2">
                <p className="num text-6xl font-bold text-white">{data.edge.score ?? "—"}<span className="text-xl text-navy-400">{data.edge.score !== null ? " / 100" : ""}</span></p>
                {data.edge.reason && <p className="text-xs text-navy-400">{data.edge.reason}</p>}
                <EdgeRadar components={data.edge.components} />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[30rem] text-sm">
                  <thead className="text-left text-xs uppercase tracking-wider text-navy-400">
                    <tr><th className="pb-2 font-medium">Metric</th><th className="pb-2 text-right font-medium">Yours</th><th className="pb-2 text-right font-medium">Score</th><th className="pb-2 pl-4 font-medium">Scale</th></tr>
                  </thead>
                  <tbody className="divide-y divide-navy-700/60">
                    {data.edge.components.map((k) => (
                      <tr key={k.key}>
                        <td className="py-2 text-navy-200">{k.label}</td>
                        <td className="num py-2 text-right text-white">{k.display}</td>
                        <td className="py-2 text-right">
                          <span className="inline-flex items-center gap-2">
                            <span className="h-1.5 w-16 overflow-hidden rounded-full bg-navy-700" aria-hidden><span className="block h-full rounded-full bg-electric" style={{ width: `${k.score ?? 0}%` }} /></span>
                            <span className="num w-8 text-white">{k.score ?? "—"}</span>
                          </span>
                        </td>
                        <td className="py-2 pl-4 text-xs text-navy-400">{k.scale}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-navy-400">Each metric is scaled 0–100 between the values shown; the Edge Score is their average. Metrics without data are left out.</p>
              </div>
            </div>
          </Card>

          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <Card>
              <CardTitle action={<span className="num text-sm text-navy-300">{money(s.startingBalance, currency)} → <span className="text-white">{money(s.endingBalance, currency)}</span></span>}>
                Equity curve
              </CardTitle>
              <EquityChart points={points} startBalance={s.startingBalance.toNumber()} currency={currency} />
              <p className="mb-2 mt-5 text-xs font-medium uppercase tracking-wider text-navy-400">Daily net P&amp;L</p>
              <DailyPnlChart points={points} currency={currency} />
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-xs text-electric-soft">View as table</summary>
                <div className="mt-2 max-h-64 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="text-left text-navy-400"><tr><th className="py-1">Day</th><th className="text-right">Trades</th><th className="text-right">Day P&amp;L</th><th className="text-right">Equity</th></tr></thead>
                    <tbody>
                      {[...data.curve].reverse().map((p) => (
                        <tr key={p.date} className="border-t border-navy-700/60">
                          <td className="py-1">{p.date}</td>
                          <td className="num text-right">{p.trades}</td>
                          <td className={cn("num text-right", pnlClass(p.pnl))}>{money(p.pnl, currency, { signed: true })}</td>
                          <td className="num text-right">{money(p.equity, currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </Card>
            <Card>
              <CardTitle>Trading insights</CardTitle>
              <div className="flex flex-col gap-3">
                {data.insights.map((i) => <InsightCard key={i.id} insight={i} />)}
              </div>
              <p className="mt-4 text-xs text-navy-400">Insights are calculated from your journal only. They describe what happened, not what will happen.</p>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            <BreakdownTable title="By setup" rows={data.bySetup} currency={currency} />
            <BreakdownTable title="By instrument" rows={data.bySymbol} currency={currency} />
            <BreakdownTable title="By weekday" rows={data.byWeekday} currency={currency} note={`Entry time in ${data.timeZone.replace(/_/g, " ")}.`} />
            <BreakdownTable title="By hour of entry" rows={data.byHour} currency={currency} note={`Entry time in ${data.timeZone.replace(/_/g, " ")}.`} />
 {data.byPlaybook.some((r) => r.key !== "No playbook") && <BreakdownTable title="By playbook" rows={data.byPlaybook} currency={currency} />}
            {data.byGrade.some((r) => r.key !== "Not graded") && <BreakdownTable title="By playbook grade" rows={data.byGrade} currency={currency} note="A = every rule met · B 75%+ · C 50%+ · D under half." />}
            <BreakdownTable title="By holding time" rows={data.byHold} currency={currency} note={`Average hold: winners ${formatDuration(s.averageHoldWinMs)}, losers ${formatDuration(s.averageHoldLossMs)}.`} />
            {data.excursions.tradesWithData > 0 && (
              <Card>
                <CardTitle>Exits &amp; excursions</CardTitle>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-xs text-navy-400">Exit efficiency</dt><dd className="num text-lg font-semibold text-white">{data.excursions.averageExitEfficiency === null ? "—" : percent(data.excursions.averageExitEfficiency * 100, 0)}</dd><dd className="text-xs text-navy-400">of the best move captured by winners</dd></div>
                  <div><dt className="text-xs text-navy-400">Left on the table</dt><dd className="num text-lg font-semibold text-white">{money(data.excursions.totalLeftOnTable, currency)}</dd><dd className="text-xs text-navy-400">open profit not banked</dd></div>
                  <div><dt className="text-xs text-navy-400">Average MAE</dt><dd className="num text-white">{data.excursions.averageMaeR === null ? "—" : `${data.excursions.averageMaeR.toFixed(2)}R`}</dd><dd className="text-xs text-navy-400">heat taken before exit</dd></div>
                  <div><dt className="text-xs text-navy-400">Average MFE</dt><dd className="num text-white">{data.excursions.averageMfeR === null ? "—" : `${data.excursions.averageMfeR.toFixed(2)}R`}</dd><dd className="text-xs text-navy-400">best open profit</dd></div>
                </dl>
                <p className="mt-3 border-t border-navy-700 pt-3 text-xs text-navy-400">
                  {data.excursions.losersWithMfeR > 0 && <>{data.excursions.losersThatWereUp1R} of {data.excursions.losersWithMfeR} losers were +1R first. </>}
                  {data.excursions.winnersWithMaeR > 0 && <>{data.excursions.winnersWithinHalfStop} of {data.excursions.winnersWithMaeR} winners never used more than half the stop. </>}
                  Based on {data.excursions.tradesWithData} trades with worst/best prices recorded.
                </p>
              </Card>
            )}
            <BreakdownTable title="By tag" rows={data.byTag} currency={currency} note="A trade with several tags counts in each." />
            <BreakdownTable title="Rule discipline" rows={data.byRules} currency={currency} />
            <BreakdownTable title="Emotional state" rows={data.byEmotion} currency={currency} note="Correlations in your journal, not a diagnosis." />
            {data.discipline ? (
              <Card>
                <CardTitle>Plan discipline</CardTitle>
                <ul className="mb-3 space-y-1 text-sm">
                  {data.discipline.byRule.map((r) => (
                    <li key={r.rule} className="flex justify-between">
                      <span className="text-navy-300">{RULE_LABELS[r.rule]}</span>
                      <span className={cn("num font-medium", r.count ? "text-loss" : "text-profit")}>{r.count}</span>
                    </li>
                  ))}
                </ul>
                <dl className="grid grid-cols-2 gap-3 border-t border-navy-700 pt-3 text-sm">
                  <div>
                    <dt className="text-xs text-navy-400">Trades within plan</dt>
                    <dd className={cn("num font-semibold", pnlClass(data.discipline.clean.netPnl))}>{money(data.discipline.clean.netPnl, currency, { signed: true })}</dd>
                    <dd className="text-xs text-navy-400">{data.discipline.clean.closedTrades} closed · avg {money(data.discipline.clean.expectancy, currency, { signed: true })}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-navy-400">Trades breaking a rule</dt>
                    <dd className={cn("num font-semibold", pnlClass(data.discipline.flagged.netPnl))}>{money(data.discipline.flagged.netPnl, currency, { signed: true })}</dd>
                    <dd className="text-xs text-navy-400">{data.discipline.flagged.closedTrades} closed · avg {money(data.discipline.flagged.expectancy, currency, { signed: true })}</dd>
                  </div>
                </dl>
                {data.discipline.recent.length > 0 && (
                  <ul className="mt-3 space-y-1 border-t border-navy-700 pt-3 text-xs">
                    {data.discipline.recent.map((v) => (
                      <li key={`${v.rule}-${v.tradeId}`}>
                        <Link href={`/trades/${v.tradeId}`} className="text-navy-200 hover:text-white">
                          <span className="text-navy-400">{v.date}</span> {v.symbol} — {RULE_LABELS[v.rule].toLowerCase()}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ) : (
              <Card>
                <CardTitle>Plan discipline</CardTitle>
                <p className="text-sm text-navy-300">
                  Add risk rules to an account — a daily loss limit, max trades per day or max risk per trade — and EDGEFORGE will flag every
                  trade that breaks them and show what rule-breaking costs you.
                </p>
                <Link href="/accounts" className="mt-3 inline-block text-sm text-electric-soft hover:underline">Set risk rules →</Link>
              </Card>
            )}
            <Card>
              <CardTitle action={<Link href="/trades" className="text-xs text-electric-soft hover:underline">All trades →</Link>}>Recent closed trades</CardTitle>
              <ul className="divide-y divide-navy-700/60 text-sm">
                {data.recent.map((r) => (
                  <li key={r.trade.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/trades/${r.trade.id}`} className="min-w-0">
                      <span className="font-medium text-white">{r.trade.symbol}</span>{" "}
                      <span className="text-xs text-navy-400">{r.trade.direction === "LONG" ? "Long" : "Short"} · <LocalTime value={r.trade.exitAt} dateOnly /></span>
                    </Link>
                    <span className={cn("num font-medium", pnlClass(r.netPnl))}>{money(r.netPnl, currency, { signed: true })}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
