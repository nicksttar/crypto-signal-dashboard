// Сигналы и честная проверка на истории. На каждой свече используется только то, что было известно к этому моменту.
import { levels, measure, pivots, WING } from "./analysis.js";
export const TYPES = {
  bounce: ["Отскок от уровня", "Цена зашла в зону и закрылась обратно, с телом в нужную сторону."],
  breakout: ["Пробой уровня", "Свеча закрылась за зоной на объёме выше обычного."],
  divergence: ["Дивергенция RSI", "Цена обновила край, а RSI уже нет: движение выдыхается."],
};
export const RULES = { reward: 2, fee: 0.001, hold: 60, warm: 250 };

/** Ищет сигналы. Свеча i видна целиком, вход будет по открытию следующей */
export function signals(c) {
  const m = measure(c), piv = pivots(c), out = [], last = {}; let known = [];
  const add = (i, type, dir, stop, level) => { const k = type + dir; if (i - (last[k] ?? -99) < 8) return; last[k] = i; out.push({ i, type, dir, stop, level }); };
  for (let i = RULES.warm; i < c.length; i++) {
    const x = c[i], p = c[i - 1], a = m.atr[i - 1]; known = levels(c, piv, m.atr, m.volume, i).slice(0, 8);
    for (const z of known) {
      if (p.c > z.hi && x.l <= z.hi && x.c > z.hi && x.c > x.o && m.fast[i - 1] >= m.fast[Math.max(0, i - 11)]) add(i, "bounce", 1, Math.min(z.lo, x.l) - 0.5 * a, z.price);
      if (p.c < z.lo && x.h >= z.lo && x.c < z.lo && x.c < x.o && m.fast[i - 1] <= m.fast[Math.max(0, i - 11)]) add(i, "bounce", -1, Math.max(z.hi, x.h) + 0.5 * a, z.price);
      const loud = x.v > 1.3 * m.volume[i - 1];
      if (loud && p.c <= z.hi && x.c > z.hi + 0.25 * a) add(i, "breakout", 1, z.lo - 0.5 * a, z.price);
      if (loud && p.c >= z.lo && x.c < z.lo - 0.25 * a) add(i, "breakout", -1, z.hi + 0.5 * a, z.price);
    }
    const now = piv.filter((q) => q.i === i - WING);
    for (const q of now) {
      const before = piv.filter((b) => b.kind === q.kind && b.i < q.i - 8 && b.i >= q.i - 60).at(-1); if (!before) continue; const r0 = m.rsi[before.i], r1 = m.rsi[q.i];
      if (q.kind === "l" && q.price < before.price && r1 > r0 + 3 && r0 < 40) add(i, "divergence", 1, q.price - 0.3 * a);
      if (q.kind === "h" && q.price > before.price && r1 < r0 - 3 && r0 > 60) add(i, "divergence", -1, q.price + 0.3 * a);
    }
  }
  return out;
}
/** Доводит сигнал до конца: цель в 2 риска, стоп или выход по времени. Задело и то и другое в одной свече, считаем стоп */
export function outcome(c, s) {
  const e = c[s.i + 1]; if (!e) return { ...s, state: "new" };
  const entry = e.o, risk = s.dir * (entry - s.stop); if (risk <= 0) return { ...s, state: "skip" };
  const target = entry + s.dir * RULES.reward * risk, done = (exit, j, state) => ({ ...s, entry, target, exit, end: j, state, r: (s.dir * (exit - entry) - RULES.fee * (entry + exit)) / risk });
  for (let j = s.i + 1; j < c.length; j++) {
    const x = c[j];
    if (s.dir > 0 ? x.l <= s.stop : x.h >= s.stop) return done(s.dir > 0 ? Math.min(s.stop, x.o) : Math.max(s.stop, x.o), j, "stop");
    if (s.dir > 0 ? x.h >= target : x.l <= target) return done(target, j, "target");
    if (j - s.i >= RULES.hold) return done(x.c, j, "time");
  }
  return { ...s, entry, target, state: "open" };
}
export function history(c) {
  const list = signals(c).map((s) => outcome(c, s)), stat = (l) => { const d = l.filter((x) => x.r !== undefined); return { n: d.length, wins: d.filter((x) => x.r > 0).length, mean: d.length ? d.reduce((a, x) => a + x.r, 0) / d.length : null }; };
  return { list, total: stat(list), types: Object.fromEntries(Object.keys(TYPES).map((t) => [t, stat(list.filter((x) => x.type === t))])) };
}
