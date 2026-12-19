'use client';
export default function MoistureChart({ points, target }: { points: { date: string; v: number }[]; target: number }) {
  const W = 320, H = 130, P = 24;
  if (!points.length) return null;
  const vals = points.map((p) => p.v).concat(target);
  const max = Math.max(...vals) + 2, min = Math.max(0, Math.min(...vals) - 2);
  const x = (i: number) => P + (points.length === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (points.length - 1));
  const y = (v: number) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      <line x1={P} x2={W - P} y1={y(target)} y2={y(target)} stroke="#059669" strokeDasharray="4 3" />
      <text x={W - P} y={y(target) - 3} fontSize="9" textAnchor="end" fill="#059669">{target}%</text>
      <path d={path} fill="none" stroke="#b45309" strokeWidth="2" />
      {points.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.v)} r="3.5" fill="#b45309" />
          <text x={x(i)} y={y(p.v) - 6} fontSize="9" textAnchor="middle">{p.v}</text>
          <text x={x(i)} y={H - 8} fontSize="8" textAnchor="middle" fill="#78716c">{p.date.slice(5)}</text>
        </g>
      ))}
    </svg>
  );
}
