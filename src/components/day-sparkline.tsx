/**
 * Intraday cumulative P&L for one day, drawn as a small area chart from zero.
 * Each point carries a native tooltip; the card beside it states the totals.
 */
export function DaySparkline({ path, label }: { path: number[]; label: string }) {
  const W = 220, H = 64, P = 4;
  const values = [0, ...path];
  const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
  const span = hi - lo || 1;
  const x = (i: number) => P + (i / Math.max(1, values.length - 1)) * (W - 2 * P);
  const y = (v: number) => P + (1 - (v - lo) / span) * (H - 2 * P);
  const end = values[values.length - 1];
  const stroke = end > 0 ? "#22c55e" : end < 0 ? "#f43f5e" : "#5b6a92";
  const fill = end > 0 ? "rgba(34,197,94,0.15)" : end < 0 ? "rgba(244,63,94,0.15)" : "transparent";
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-full" role="img" aria-label={label} preserveAspectRatio="none">
      <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="#22305a" strokeDasharray="3 3" />
      <path d={`${line}L${x(values.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={fill} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {values.slice(1).map((v, i) => (
        <circle key={i} cx={x(i + 1)} cy={y(v)} r="3" fill={stroke}>
          <title>{`After trade ${i + 1}: ${v >= 0 ? "+" : ""}${v.toFixed(2)}`}</title>
        </circle>
      ))}
    </svg>
  );
}
