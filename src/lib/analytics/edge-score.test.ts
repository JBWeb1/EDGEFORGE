import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeEdgeScore } from "./edge-score";
import { dailyEquityCurve, summarize } from "./metrics";
import { computeClosedResults, type TradeInput } from "./trade-math";

let n = 0;
const day = (d: number, pnl: number): TradeInput => ({
  id: `e${++n}`,
  symbol: "AAPL",
  direction: "LONG",
  quantity: "1",
  entryPrice: "100",
  entryAt: new Date(Date.UTC(2026, 2, d, 10)),
  exitPrice: String(100 + pnl),
  exitAt: new Date(Date.UTC(2026, 2, d, 11)),
});

describe("computeEdgeScore", () => {
  it("averages the six mapped metrics", () => {
    // 12 trades on 12 days: 8 wins of +30, 4 losses of -20, start balance 1000.
    const trades = [...Array(8)].map((_, i) => day(i + 1, 30)).concat([...Array(4)].map((_, i) => day(i + 9, -20)));
    const results = computeClosedResults(trades);
    const s = summarize(results, 1000);
    const e = computeEdgeScore(s, dailyEquityCurve(results, 1000));
    const by = Object.fromEntries(e.components.map((c) => [c.key, c.score]));
    // Win rate 66.7% -> (66.7-30)/40 = 92; PF 240/80 = 3 -> 100; payoff 30/20 = 1.5 -> 50;
    // drawdown 80/1240 = 6.45% -> (30-6.45)/25 = 94; recovery 160/80 = 2 -> 40; green days 66.7% -> 92.
    assert.deepEqual(by, { winRate: 92, profitFactor: 100, payoff: 50, drawdown: 94, recovery: 40, consistency: 92 });
    assert.equal(e.score, Math.round((92 + 100 + 50 + 94 + 40 + 92) / 6));
  });

  it("withholds the score with too few trades", () => {
    const results = computeClosedResults([day(1, 10), day(2, -5)]);
    const e = computeEdgeScore(summarize(results, 1000), dailyEquityCurve(results, 1000));
    assert.equal(e.score, null);
    assert.match(e.reason!, /10 closed trades/);
  });

  it("clamps to the 0–100 range", () => {
    const trades = [...Array(10)].map((_, i) => day(i + 1, -10));
    const results = computeClosedResults(trades);
    const e = computeEdgeScore(summarize(results, 1000), dailyEquityCurve(results, 1000));
    assert.ok(e.components.every((c) => c.score === null || (c.score >= 0 && c.score <= 100)));
    assert.equal(e.components.find((c) => c.key === "winRate")!.score, 0);
  });
});
