import type { Metadata } from "next";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { Badge, ButtonLink, Card, CardTitle, EmptyState, PageHeader, cn } from "@/components/ui";
import { zonedTimeToUtc } from "@/lib/analytics/timezone";
import { computeTradeResult, isClosed } from "@/lib/analytics/trade-math";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/data/settings";
import { knownSetups, playbookOptions, tradeToFormValues } from "@/lib/data/trade-form";
import { toTradeInput, TRADE_EXTRAS } from "@/lib/data/trades";
import { formatDuration, money, plain, pnlClass, rMultiple } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { ReviewForm } from "./review-form";

export const metadata: Metadata = { title: "Review trades" };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default async function ReviewPage({ searchParams }: PageProps<"/review">) {
  const user = await requireUser();
  const sp = await searchParams;
  const date = str(sp.date) && /^\d{4}-\d{2}-\d{2}$/.test(str(sp.date)!) ? str(sp.date) : undefined;
  const skip = (str(sp.skip) ?? "").split(",").filter(Boolean).slice(0, 200);
  const { timeZone } = await getSettings(user.id);

  let window = {};
  if (date) {
    const [y, m, d] = date.split("-").map(Number);
    window = { exitAt: { gte: zonedTimeToUtc(y, m, d, 0, 0, 0, 0, timeZone), lt: zonedTimeToUtc(y, m, d + 1, 0, 0, 0, 0, timeZone) } };
  }
  const where = { userId: user.id, exitPrice: { not: null }, reviewedAt: null, ...window };

  const [remaining, trade, playbooks, setups] = await Promise.all([
    prisma.trade.count({ where }),
    prisma.trade.findFirst({
      where: { ...where, id: { notIn: skip } },
      orderBy: [{ exitAt: "asc" }, { id: "asc" }],
      include: { account: { select: { name: true, currency: true } }, ...TRADE_EXTRAS, rulesMet: { select: { id: true } } },
    }),
    playbookOptions(user.id),
    knownSetups(user.id),
  ]);

  const scope = date ? `on ${new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}` : "";

  if (!trade) {
    return (
      <>
        <PageHeader title="Review trades" />
        <EmptyState
          title={remaining > 0 ? "You skipped the rest" : `All caught up${scope ? ` ${scope}` : ""}`}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {remaining > 0 && <ButtonLink href={date ? `/review?date=${date}` : "/review"}>Review skipped trades</ButtonLink>}
              <ButtonLink href="/days" variant="secondary">Day view</ButtonLink>
              <ButtonLink href="/dashboard" variant="secondary">Dashboard</ButtonLink>
            </div>
          }
        >
          {remaining > 0
            ? `${remaining} trade${remaining === 1 ? "" : "s"} still need a review.`
            : "Every closed trade has been reviewed. Reviewed trades make your playbook grades, emotion stats and AI coach far more accurate."}
        </EmptyState>
      </>
    );
  }

  const input = toTradeInput(trade);
  const r = isClosed(input) ? computeTradeResult(input) : null;
  const v = tradeToFormValues(trade);
  const skipHref = `/review?${new URLSearchParams({ ...(date ? { date } : {}), skip: [...skip, trade.id].join(",") })}`;

  return (
    <>
      <PageHeader
        title="Review trades"
        description={`${remaining} trade${remaining === 1 ? "" : "s"} to review${scope ? ` ${scope}` : ""}. About 30 seconds each.`}
        actions={date ? <ButtonLink href="/review" variant="ghost">All days</ButtonLink> : undefined}
      />
      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <Card className="h-fit lg:sticky lg:top-8">
          <CardTitle action={r && <Badge tone={r.outcome === "WIN" ? "profit" : r.outcome === "LOSS" ? "loss" : "neutral"}>{r.outcome.toLowerCase()}</Badge>}>
            <Link href={`/trades/${trade.id}`} className="hover:text-electric-soft">{trade.symbol} · {trade.direction === "LONG" ? "Long" : "Short"}</Link>
          </CardTitle>
          <p className={cn("num text-3xl font-semibold", pnlClass(r?.netPnl))}>{r ? money(r.netPnl, trade.account.currency, { signed: true }) : "—"}</p>
          <p className={cn("num mt-1 text-sm", pnlClass(r?.rMultiple))}>{r ? rMultiple(r.rMultiple) : ""}</p>
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-navy-400">Entry</dt><dd className="num text-right text-white">{plain(trade.entryPrice)} · <LocalTime value={trade.entryAt} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-navy-400">Exit</dt><dd className="num text-right text-white">{plain(trade.exitPrice)} · <LocalTime value={trade.exitAt} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-navy-400">Size</dt><dd className="num text-white">{plain(trade.quantity)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-navy-400">Stop</dt><dd className="num text-white">{plain(trade.stopLoss)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-navy-400">Held</dt><dd className="num text-white">{formatDuration(r?.holdingMs ?? null)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-navy-400">Account</dt><dd className="text-white">{trade.account.name}</dd></div>
          </dl>
        </Card>
        <ReviewForm
          values={{
            id: trade.id,
            setup: v.setup,
            emotion: v.emotion,
            followedRules: v.followedRules,
            confidence: v.confidence,
            playbookId: v.playbookId,
            rulesMet: v.rulesMet,
            notes: v.notes,
            tags: v.tags,
          }}
          playbooks={playbooks}
          setups={setups}
          date={date}
          skipHref={skipHref}
        />
      </div>
    </>
  );
}
