import type { EdgeComponent } from "@/lib/analytics/edge-score";

/**
 * Six-axis radar of the Edge Score components (0–100 each). Axes with no data
 * sit at the centre and are labelled "—"; the list beside it carries the values.
 */
export function EdgeRadar({ components }: { components: EdgeComponent[] }) {
  const size = 320, c = size / 2, r = 96;
  const angle = (i: number) => (-Math.PI / 2) + (i * 2 * Math.PI) / components.length;
  const pt = (i: number, v: number) => [c + Math.cos(angle(i)) * r * (v / 100), c + Math.sin(angle(i)) * r * (v / 100)];
  const poly = components.map((k, i) => pt(i, k.score ?? 0).map((n) => n.toFixed(1)).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-auto w-full max-w-[300px]" role="img" aria-label={`Edge Score breakdown: ${components.map((k) => `${k.label} ${k.score ?? "no data"}`).join(", ")}`}>
      {[25, 50, 75, 100].map((ring) => (
        <polygon key={ring} points={components.map((_, i) => pt(i, ring).join(",")).join(" ")} fill="none" stroke="#22305a" strokeWidth="1" />
      ))}
      {components.map((_, i) => {
        const [x, y] = pt(i, 100);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="#22305a" strokeWidth="1" />;
      })}
      <polygon points={poly} fill="rgba(47,123,255,0.25)" stroke="#2f7bff" strokeWidth="2" strokeLinejoin="round" />
      {components.map((k, i) => {
        const [x, y] = pt(i, k.score ?? 0);
        const [lx, ly] = pt(i, 122);
        return (
          <g key={k.key}>
            <circle cx={x} cy={y} r="4" fill="#2f7bff" stroke="#0a1022" strokeWidth="2">
              <title>{`${k.label}: ${k.display} → ${k.score ?? "no data"} / 100`}</title>
            </circle>
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" className="fill-navy-300 text-[10px]">{k.label}</text>
          </g>
        );
      })}
    </svg>
  );
}
