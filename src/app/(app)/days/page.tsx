import type { Metadata } from "next";
import Link from "next/link";
import { DaySparkline } from "@/components/day-sparkline";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, cn } from "@/components/ui";
import { prisma } from "@/lib/db";
import { resolveScope } from "@/lib/data/dashboard";
import { listDayCards } from "@/lib/data/days";
import { getSettings } from "@/lib/data/settings";
import { money, percent, pnlClass } from "@/lib/format";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Day view" };

const PAGE_DAYS = 15;

export default async function DayViewPage({ searchParams }: PageProps<"/days">) {
  const user = await requireUser();
  const sp = await searchParams;
  const [accounts, { timeZone }] = await Promise.all([
    prisma.tradingAccount.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    getSettings(user.id),
  ]);
  if (accounts.length === 0) return <EmptyState title="Add an account first" action={<ButtonLink href="/accounts">Add account</ButtonLink>} />;

  const { canCombine, selected, scope, currency } = resolveScope(accounts, typeof sp.account === "string" ? sp.account : undefined);
  const days = await listDayCards(user.id, scope.map((a) => a.id), timeZone);
  const page = Math.max(1, Number(sp.page) || 1);
  const pages = Math.max(1, Math.ceil(days.length / PAGE_DAYS));
  const visible = days.slice((page - 1) * PAGE_DAYS, page * PAGE_DAYS);
  const href = (patch: { account?: string | null; page?: number }) => {
    const q = new URLSearchParams();
    const account = patch.account === undefined ? selected?.id : patch.account;
    if (account) q.set("account", account);
    if ((patch.page ?? 1) > 1) q.set("page", String(patch.page));
    return `/days${q.size ? `?${q}` : ""}`;
  };
  const tab = (on: boolean) => cn("rounded-md px-3 py-1.5 text-sm", on ? "bg-electric text-white" : "text-navy-300 hover:text-white");

  return (
    <>
      <PageHeader
        title="Day view"
        description={`Every trading day at a glance: P&L through the day, stats, and whether it's journaled and reviewed. Days in ${timeZone.replace(/_/g, " ")}.`}
        actions={<ButtonLink href="/start">Start my day</ButtonLink>}
      />
      {(canCombine || accounts.length > 1) && (
        <div className="mb-4 flex flex-wrap gap-1 self-start rounded-lg border border-navy-700 bg-navy-850 p-1">
          {canCombine && <Link href={href({ account: null })} className={tab(!selected)}>All accounts</Link>}
          {accounts.map((a) => <Link key={a.id} href={href({ account: a.id })} className={tab(selected?.id === a.id)}>{a.name}</Link>)}
        </div>
      )}
      {visible.length === 0 ? (
        <EmptyState title="No closed trades yet" action={<div className="flex gap-2"><ButtonLink href="/trades/new">Log a trade</ButtonLink><ButtonLink href="/import" variant="secondary">Import</ButtonLink></div>} />
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((d) => {
            const label = new Date(`${d.date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
            const pf = d.grossLoss.isZero() ? null : d.grossProfit.div(d.grossLoss.abs()).toNumber();
            const toReview = d.trades - d.reviewed;
            return (
              <Card key={d.date} className="grid items-center gap-4 p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.6fr)_auto]">
                <div className="min-w-0">
                  <Link href={`/days/${d.date}`} className="font-semibold text-white hover:text-electric-soft">{label}</Link>
                  <p className={cn("num mt-1 text-2xl font-semibold", pnlClass(d.net))}>{money(d.net, currency, { signed: true })}</p>
                </div>
                <DaySparkline path={d.path} label={`Cumulative P&L through ${label}, ending at ${money(d.net, currency, { signed: true })}`} />
                <dl className="grid grid-cols-4 gap-2 text-sm">
                  <div><dt className="text-xs text-navy-400">Trades</dt><dd className="num text-white">{d.trades}</dd></div>
                  <div><dt className="text-xs text-navy-400">Win rate</dt><dd className="num text-white">{percent((d.wins / d.trades) * 100, 0)}</dd></div>
                  <div><dt className="text-xs text-navy-400">W / L</dt><dd className="num text-white">{d.wins} / {d.losses}</dd></div>
                  <div><dt className="text-xs text-navy-400">Profit factor</dt><dd className="num text-white">{pf === null ? (d.wins ? "∞" : "—") : pf.toFixed(2)}</dd></div>
                </dl>
                <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-end">
                  <div className="flex gap-1.5">
                    <Badge tone={d.hasNote ? "profit" : "neutral"}>{d.hasNote ? "✓ Journaled" : "No journal"}</Badge>
                    <Badge tone={toReview === 0 ? "profit" : "info"}>{toReview === 0 ? "✓ Reviewed" : `${toReview} to review`}</Badge>
                  </div>
                  <div className="flex gap-3 text-sm">
                    {toReview > 0 && <Link href={`/review?date=${d.date}`} className="text-electric-soft hover:underline">Review →</Link>}
                    <Link href={`/days/${d.date}`} className="text-navy-300 hover:text-white">Open day</Link>
                  </div>
                </div>
              </Card>
            );
          })}
          {pages > 1 && (
            <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
              {page > 1 ? <Link href={href({ page: page - 1 })} className="text-electric-soft hover:underline">← Newer days</Link> : <span />}
              <span className="text-navy-400">Page {page} of {pages}</span>
              {page < pages ? <Link href={href({ page: page + 1 })} className="text-electric-soft hover:underline">Older days →</Link> : <span />}
            </nav>
          )}
        </div>
      )}
    </>
  );
}
