/** Дуга из десяти делений */
export default function Gauge({ value, live }) {
  const cells = Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (0.8 + (i / 10) * 1.4), b = a + Math.PI * 0.115, p = (r, t) => `${100 + r * Math.cos(t)} ${100 + r * Math.sin(t)}`; return `M${p(92, a)}A92 92 0 0 1 ${p(92, b)}L${p(72, b)}A72 72 0 0 0 ${p(72, a)}Z`; });
  return (
    <svg className="gauge" data-live={live || undefined} viewBox="0 0 200 172" role="img" aria-label={live ? "Идёт анализ" : `Надёжность ${value} из 10`}>
      <circle cx="100" cy="100" r="62" className="ring" /><circle cx="100" cy="100" r="98" className="ring thin" />
      {cells.map((d, i) => <path key={i} d={d} className="cell" data-on={(!live && i < value) || undefined} style={{ "--i": i }} />)}
      <text x="100" y={live ? 112 : 116} className="big">{live ? "···" : value}</text>{!live && <text x="100" y="142" className="of">из 10</text>}
    </svg>
  );
}
