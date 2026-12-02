import type { EquityPoint, Summary } from "./metrics";

/**
 * Edge Score: one 0–100 health check built from six metrics. Each metric is
 * mapped linearly onto 0–100 between a "weak" and a "strong" value (below
 * weak = 0, above strong = 100) and the score is their plain average. The
 * ranges are EDGEFORGE's own rules of thumb, shown to the user, not an
 * industry benchmark.
 */

export type EdgeComponent = {
  key: "winRate" | "profitFactor" | "payoff" | "drawdown" | "recovery" | "consistency";
  label: string;
  /** The metric itself, formatted for display. */
  display: string;
  /** 0–100, or null when there isn't enough data for it. */
  score: number | null;
  /** How the metric maps onto the score, in words. */
  scale: string;
};

export type EdgeScore = {
  score: number | null;
  components: EdgeComponent[];
  /** Why there's no overall score, when there isn't one. */
  reason?: string;
};

export const MIN_TRADES_FOR_SCORE = 10;

const scale = (value: number, weak: number, strong: number) =>
  Math.round(Math.min(100, Math.max(0, ((value - weak) / (strong - weak)) * 100)));

export function computeEdgeScore(s: Summary, days: EquityPoint[]): EdgeScore {
  const green = days.filter((d) => d.pnl.gt(0)).length;
  const consistency = days.length ? (green / days.length) * 100 : null;
  const net = s.netPnl.toNumber();
  const dd = s.maxDrawdown.toNumber();
  const recovery = dd > 0 ? net / dd : null;

  const components: EdgeComponent[] = [
    {
      key: "winRate",
      label: "Win rate",
      display: s.winRate === null ? "—" : `${s.winRate.toFixed(1)}%`,
      score: s.winRate === null ? null : scale(s.winRate, 30, 70),
      scale: "30% = 0 · 70% = 100",
    },
    {
      key: "profitFactor",
      label: "Profit factor",
      display: s.profitFactor === null ? (s.wins > 0 ? "No losses" : "—") : s.profitFactor.toFixed(2),
      score: s.profitFactor === null ? (s.wins > 0 ? 100 : null) : scale(s.profitFactor, 0.8, 2.5),
      scale: "0.8 = 0 · 2.5 = 100",
    },
    {
      key: "payoff",
      label: "Avg win / loss",
      display: s.payoffRatio === null ? "—" : s.payoffRatio.toFixed(2),
      score: s.payoffRatio === null ? null : scale(s.payoffRatio, 0.5, 2.5),
      scale: "0.5 = 0 · 2.5 = 100",
    },
    {
      key: "drawdown",
      label: "Max drawdown",
      display: s.maxDrawdownPct === null ? "—" : `${s.maxDrawdownPct.toFixed(1)}%`,
      // Lower is better, so the scale runs backwards.
      score: s.maxDrawdownPct === null ? null : scale(-s.maxDrawdownPct, -30, -5),
      scale: "30% = 0 · 5% = 100 (needs a starting balance)",
    },
    {
      key: "recovery",
      label: "Recovery factor",
      display: recovery === null ? (net > 0 ? "No drawdown" : "—") : recovery.toFixed(2),
      score: recovery === null ? (net > 0 && s.closedTrades > 0 ? 100 : null) : scale(recovery, 0, 5),
      scale: "net profit ÷ max drawdown: 0 = 0 · 5 = 100",
    },
    {
      key: "consistency",
      label: "Green days",
      display: consistency === null ? "—" : `${consistency.toFixed(0)}%`,
      score: consistency === null ? null : scale(consistency, 30, 70),
      scale: "share of profitable trading days: 30% = 0 · 70% = 100",
    },
  ];

  if (s.closedTrades < MIN_TRADES_FOR_SCORE) {
    return { score: null, components, reason: `Needs at least ${MIN_TRADES_FOR_SCORE} closed trades.` };
  }
  const scored = components.flatMap((c) => (c.score === null ? [] : [c.score]));
  if (scored.length < 3) return { score: null, components, reason: "Not enough data yet." };
  return { score: Math.round(scored.reduce((a, b) => a + b, 0) / scored.length), components };
}
