import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, Card, CardTitle, PageHeader, cn } from "@/components/ui";
import { todayStatus } from "@/lib/analytics/rules";
import { zonedParts } from "@/lib/analytics/timezone";
import { prisma } from "@/lib/db";
import { listDayCards } from "@/lib/data/days";
import { getSettings } from "@/lib/data/settings";
import { toTradeInput } from "@/lib/data/trades";
import { money, pnlClass } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { NoteForm } from "../days/note-form";

export const metadata: Metadata = { title: "Start my day" };

export default async function StartMyDayPage() {
  const user = await requireUser();
  const { timeZone } = await getSettings(user.id);
  const now = new Date();
  const today = zonedParts(now, timeZone);
  const [accounts, note, toReview] = await Promise.all([
    prisma.tradingAccount.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, include: { trades: true } }),
    prisma.dailyNote.findUnique({ where: { userId_date: { userId: user.id, date: today.date } } }),
    prisma.trade.count({ where: { userId: user.id, exitPrice: { not: null }, reviewedAt: null } }),
  ]);

  const rules = accounts
    .filter((a) => a.dailyLossLimit || a.maxTradesPerDay || a.maxRiskPerTrade)
    .map((a) => ({
      account: a,
      status: todayStatus(
        a.trades.map(toTradeInput),
        { dailyLossLimit: a.dailyLossLimit?.toString() ?? null, maxTradesPerDay: a.maxTradesPerDay },
        timeZone,
        now,
      ),
    }));

  // The most recent trading day before today, per account currency (first account's currency wins ties).
  const primary = accounts[0];
  const lastDay = primary
    ? (await listDayCards(user.id, accounts.filter((a) => a.currency === primary.currency).map((a) => a.id), timeZone)).find((d) => d.date < today.date)
    : undefined;

  const hour = today.hour;
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLabel = new Date(`${today.date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  const steps = [
    { done: toReview === 0, label: "Review yesterday's trades", detail: toReview === 0 ? "All caught up" : `${toReview} waiting`, href: "/review" },
    { done: Boolean(note?.premarket), label: "Write your pre-market plan", detail: note?.premarket ? "Done" : "Below", href: "#plan" },
    { done: rules.length > 0, label: "Know your limits for today", detail: rules.length ? "Rules set" : "No rules set yet", href: rules.length ? "#limits" : "/accounts" },
  ];

  return (
    <>
      <PageHeader title={`${greeting}, ${user.name.split(" ")[0]}`} description={`${dateLabel} · three steps before the open.`} />

      <ol className="mb-6 grid gap-3 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link href={s.href} className={cn("flex h-full items-center gap-3 rounded-xl border p-4 transition-colors hover:border-electric", s.done ? "border-profit/40 bg-profit/5" : "border-navy-700 bg-navy-850/80")}>
              <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold", s.done ? "bg-profit text-navy-950" : "bg-navy-700 text-white")} aria-hidden>
                {s.done ? "✓" : i + 1}
              </span>
              <span>
                <span className="block font-medium text-white">{s.label}</span>
                <span className="block text-xs text-navy-400">{s.detail}{s.done ? "" : " →"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card id="plan">
          <CardTitle>Today&apos;s plan</CardTitle>
          <NoteForm key={today.date} date={today.date} note={note} />
        </Card>
        <div className="flex flex-col gap-6">
          <Card id="limits">
            <CardTitle>Your limits today</CardTitle>
            {rules.length === 0 ? (
              <p className="text-sm text-navy-300">
                No risk rules yet. <Link href="/accounts" className="text-electric-soft hover:underline">Set a daily loss limit and max trades</Link> and EDGEFORGE will tell you when to stop.
              </p>
            ) : (
              <ul className="space-y-3 text-sm">
                {rules.map(({ account, status }) => (
                  <li key={account.id} className="rounded-lg border border-navy-700 p-3">
                    <p className="font-medium text-white">{account.name}</p>
                    <p className="mt-1 text-navy-300">
                      {status.dailyLossLimit && <>Stop if today&apos;s loss reaches <span className="num text-white">{money(status.dailyLossLimit.neg(), account.currency)}</span>. </>}
                      {status.maxTradesPerDay && <>Max <span className="num text-white">{status.maxTradesPerDay}</span> trades ({status.tradesToday} taken). </>}
                      {account.maxRiskPerTrade && <>Risk ≤ <span className="num text-white">{money(account.maxRiskPerTrade, account.currency)}</span> per trade.</>}
                    </p>
                    {(status.lossLimitHit || status.tradesLimitHit) && <p className="mt-1 font-medium text-loss">⛔ A daily limit is already reached. No more trades today.</p>}
                  </li>
                ))}
              </ul>
            )}
            <ButtonLink href="/tools" variant="secondary" className="mt-4">Position size calculator</ButtonLink>
          </Card>
          <Card>
            <CardTitle>Last session</CardTitle>
            {lastDay ? (
              <>
                <p className={cn("num text-2xl font-semibold", pnlClass(lastDay.net))}>{money(lastDay.net, primary!.currency, { signed: true })}</p>
                <p className="mt-1 text-sm text-navy-300">
                  {new Date(`${lastDay.date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" })} · {lastDay.trades} trades · {lastDay.wins}W {lastDay.losses}L
                </p>
                <div className="mt-3 flex gap-3 text-sm">
                  <Link href={`/days/${lastDay.date}`} className="text-electric-soft hover:underline">Open that day →</Link>
                  <Link href="/coach" className="text-navy-300 hover:text-white">Ask the coach</Link>
                </div>
              </>
            ) : (
              <p className="text-sm text-navy-300">No earlier trading days yet.</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
