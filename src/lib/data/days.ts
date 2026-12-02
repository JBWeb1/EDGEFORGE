import "server-only";
import Decimal from "decimal.js";
import { prisma } from "@/lib/db";
import { zonedParts, zonedTimeToUtc } from "@/lib/analytics/timezone";
import { computeTradeResult, isClosed } from "@/lib/analytics/trade-math";
import { getSettings } from "@/lib/data/settings";
import { TRADE_EXTRAS, toTradeInput } from "@/lib/data/trades";

export const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function shiftDay(date: string, by: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + by)).toISOString().slice(0, 10);
}

/** Trades entered or closed on a local trading day, plus that day's journal note. */
export async function getDay(userId: string, date: string) {
  const { timeZone } = await getSettings(userId);
  const [y, m, d] = date.split("-").map(Number);
  const start = zonedTimeToUtc(y, m, d, 0, 0, 0, 0, timeZone);
  const end = zonedTimeToUtc(y, m, d + 1, 0, 0, 0, 0, timeZone);

  const [trades, note] = await Promise.all([
    prisma.trade.findMany({
      where: {
        userId,
        OR: [{ entryAt: { gte: start, lt: end } }, { exitAt: { gte: start, lt: end } }],
      },
      orderBy: { entryAt: "asc" },
      include: { account: { select: { name: true, currency: true } }, ...TRADE_EXTRAS },
    }),
    prisma.dailyNote.findUnique({ where: { userId_date: { userId, date } } }),
  ]);

  const rows = trades.map((t) => {
    const input = toTradeInput(t);
    const result = isClosed(input) ? computeTradeResult(input) : null;
    const closedToday = !!t.exitAt && t.exitAt >= start && t.exitAt < end;
    return { trade: t, result, closedToday };
  });

  // Realised P&L per currency for trades closed on this day.
  const realised = new Map<string, Decimal>();
  for (const r of rows) {
    if (r.result && r.closedToday) {
      const cur = r.trade.account.currency;
      realised.set(cur, (realised.get(cur) ?? new Decimal(0)).plus(r.result.netPnl));
    }
  }
  return { timeZone, rows, note, realised: [...realised.entries()] };
}

export type DayCard = {
  date: string;
  trades: number;
  wins: number;
  losses: number;
  net: Decimal;
  grossProfit: Decimal;
  grossLoss: Decimal;
  /** Cumulative net P&L after each trade that day, in exit order. */
  path: number[];
  reviewed: number;
  hasNote: boolean;
};

/**
 * One card per trading day (by exit time in the user's time zone) for the
 * accounts in scope, newest first.
 */
export async function listDayCards(userId: string, accountIds: string[], timeZone: string) {
  const [trades, notes] = await Promise.all([
    prisma.trade.findMany({
      where: { userId, accountId: { in: accountIds }, exitPrice: { not: null } },
      orderBy: [{ exitAt: "asc" }, { id: "asc" }],
    }),
    prisma.dailyNote.findMany({ where: { userId }, select: { date: true, premarket: true, review: true } }),
  ]);
  const noted = new Set(notes.filter((n) => n.premarket || n.review).map((n) => n.date));
  const byDay = new Map<string, DayCard>();
  for (const t of trades) {
    const input = toTradeInput(t);
    if (!isClosed(input)) continue;
    const r = computeTradeResult(input);
    const date = zonedParts(t.exitAt!, timeZone).date;
    let c = byDay.get(date);
    if (!c) {
      c = { date, trades: 0, wins: 0, losses: 0, net: new Decimal(0), grossProfit: new Decimal(0), grossLoss: new Decimal(0), path: [], reviewed: 0, hasNote: noted.has(date) };
      byDay.set(date, c);
    }
    c.trades += 1;
    if (r.outcome === "WIN") { c.wins += 1; c.grossProfit = c.grossProfit.plus(r.netPnl); }
    if (r.outcome === "LOSS") { c.losses += 1; c.grossLoss = c.grossLoss.plus(r.netPnl); }
    c.net = c.net.plus(r.netPnl);
    c.path.push(c.net.toNumber());
    if (t.reviewedAt) c.reviewed += 1;
  }
  return [...byDay.values()].sort((a, b) => b.date.localeCompare(a.date));
}
