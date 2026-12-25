// Разбор графика. Все размеры меряются в ATR (обычный ход одной свечи), поэтому работает на любой монете и периоде.
import { adx, atr, average, ema, rsi } from "./indicators.js";

/** Сколько свечей с каждой стороны должны быть ниже вершины, чтобы она считалась вершиной */
export const WING = 5;
const LOOK = 500, HALF = 300;

/** Вершины и впадины. Точка известна только через WING свечей после себя */
export function pivots(c, w = WING) {
  const out = [];
  for (let i = w; i < c.length - w; i++) {
    let hi = true, lo = true;
    for (let k = i - w; k <= i + w && (hi || lo); k++) { if (k === i) continue; if (k < i ? c[k].h >= c[i].h : c[k].h > c[i].h) hi = false; if (k < i ? c[k].l <= c[i].l : c[k].l < c[i].l) lo = false; }
    if (hi) out.push({ i, price: c[i].h, kind: "h" }); if (lo) out.push({ i, price: c[i].l, kind: "l" });
  }
  return out;
}

/** Уровни: цены, у которых график разворачивался хотя бы дважды. end: сколько свечей уже видно */
export function levels(c, piv, a, volume, end = c.length) {
  const size = a[end - 1]; if (!size) return [];
  const width = size * 0.45, pts = piv.filter((p) => p.i + WING < end && p.i >= end - LOOK).map((p) => ({ ...p, w: 0.5 ** ((end - p.i) / HALF) * (1 + 0.3 * Math.min(1, Math.max(0, c[p.i].v / (volume[p.i] || c[p.i].v) - 1))) }));
  const found = [], free = new Set(pts);
  while (free.size) {
    let best = null;
    for (const m of free) { let s = 0; for (const p of free) if (Math.abs(p.price - m.price) <= width) s += p.w; if (!best || s > best.s) best = { s, m }; }
    const own = [...free].filter((p) => Math.abs(p.price - best.m.price) <= width).sort((x, y) => x.i - y.i); own.forEach((p) => free.delete(p));
    const touches = own.filter((p, i) => !i || p.i - own[i - 1].i >= WING); if (touches.length < 2) { if (best.s < 0.3) break; continue; }
    const price = own.reduce((n, p) => n + p.price * p.w, 0) / own.reduce((n, p) => n + p.w, 0);
    if (found.some((l) => Math.abs(l.price - price) < size)) continue;
    found.push({ price, lo: Math.min(...own.map((p) => p.price)), hi: Math.max(...own.map((p) => p.price)), touches, score: best.s, flip: own.some((p) => p.kind === "h") && own.some((p) => p.kind === "l") });
  }
  return found.sort((x, y) => y.score - x.score);
}
/** Ближайшие уровни вокруг цены: до count сильных снизу и сверху, по порядку от цены */
export function around(list, price, size, count = 3) {
  const near = (l, up) => (up ? l.price > price : l.price <= price) && Math.abs(l.price - price) < size * 25;
  const pick = (up) => list.filter((l) => near(l, up)).slice(0, count + 1).sort((x, y) => Math.abs(x.price - price) - Math.abs(y.price - price)).slice(0, count).map((l) => ({ ...l, side: up ? "resistance" : "support" }));
  return { below: pick(false), above: pick(true) };
}

/** Линия тренда по впадинам (снизу) или вершинам (сверху). Закрытие за линией её отменяет, свежий пробой помечается */
export function trendline(c, piv, a, kind) {
  const end = c.length, size = a[end - 1], from = Math.max(0, end - 260), pts = piv.filter((p) => p.kind === kind && p.i >= from), s = kind === "l" ? 1 : -1; let best = null;
  if (!size) return null;
  for (let x = 0; x < pts.length; x++) for (let y = x + 1; y < pts.length; y++) {
    const p = pts[x], q = pts[y]; if (q.i - p.i < 12) continue;
    const k = (q.price - p.price) / (q.i - p.i), at = (i) => p.price + k * (i - p.i); let cut = 0;
    for (let i = p.i; i < end; i++) if (s * (c[i].c - at(i)) < -0.4 * size) { cut = i; break; }
    if (cut && cut < end - 6) continue;
    const touches = pts.filter((t) => t.i >= p.i && Math.abs(t.price - at(t.i)) <= 0.35 * size).filter((t, i, l) => !i || t.i - l[i - 1].i >= WING);
    if (touches.length < 2 || end - p.i < 30 || Math.abs(c[end - 1].c - at(end - 1)) > 8 * size) continue;
    const score = touches.length * 10 + (end - p.i) / 25 - (end - touches.at(-1).i) / 15;
    if (!best || score > best.score) best = { kind, k, start: p.i, price: p.price, touches, broken: !!cut, score, now: at(end - 1), slope: Math.abs(k) * 50 < 0.8 * size ? 0 : Math.sign(k) };
  }
  return best;
}
/** Что вместе рисуют две линии */
export function shape(low, high, size, length) {
  if (!low || !high || low.broken || high.broken) return null;
  const gap = high.now - low.now, start = Math.max(low.start, high.start), was = high.price + high.k * (start - high.start) - (low.price + low.k * (start - low.start)); if (gap <= 0 || was <= 0 || length - start < 25) return null;
  if (gap < was * 0.65) return "narrow"; if (gap > was * 1.5) return "wide";
  return low.slope > 0 && high.slope > 0 ? "up" : low.slope < 0 && high.slope < 0 ? "down" : low.slope === 0 && high.slope === 0 ? "flat" : null;
}

/** Структура по Доу: чередуем вершины и впадины, мелкие ходы пропускаем */
export function structure(piv, size) {
  const z = [];
  for (const p of piv) { const last = z.at(-1); if (last && last.kind === p.kind) { if (p.kind === "h" ? p.price >= last.price : p.price <= last.price) z[z.length - 1] = p; } else if (!last || Math.abs(p.price - last.price) >= 1.5 * size) z.push(p); }
  const h = z.filter((p) => p.kind === "h").slice(-2), l = z.filter((p) => p.kind === "l").slice(-2); if (h.length < 2 || l.length < 2) return { dir: 0, h, l };
  const up = h[1].price > h[0].price, low = l[1].price > l[0].price; return { dir: up && low ? 1 : !up && !low ? -1 : 0, h, l };
}
/** Тренд из трёх независимых голосов: структура, место относительно средних и наклон средней */
export function trend(c, piv, m) {
  const n = c.length - 1, size = m.atr[n], price = c[n].c, s = structure(piv, size || 0), slow = m.slow[n] ?? null, fast = m.fast[n];
  const place = fast == null ? 0 : slow == null ? Math.sign(price - fast) : price > fast && fast > slow ? 1 : price < fast && fast < slow ? -1 : 0;
  const back = m.fast[n - 10], tilt = back == null || !size ? 0 : fast - back > 0.5 * size ? 1 : back - fast > 0.5 * size ? -1 : 0, sum = s.dir + place + tilt, power = m.adx[n];
  return { dir: sum >= 2 ? 1 : sum <= -2 ? -1 : 0, votes: { structure: s.dir, place, tilt }, power, strong: power >= 25, weak: power < 20, swing: s };
}
export function measure(c) {
  const close = c.map((x) => x.c); return { fast: ema(close, 50), slow: ema(close, 200), rsi: rsi(close), atr: atr(c), adx: adx(c), volume: average(c.map((x) => x.v), 20) };
}

/** Весь разбор закрытых свечей */
export function analyse(c, price = c.at(-1).c) {
  const m = measure(c), piv = pivots(c), size = m.atr.at(-1), all = levels(c, piv, m.atr, m.volume), { below, above } = around(all, price, size), low = trendline(c, piv, m.atr, "l"), high = trendline(c, piv, m.atr, "h");
  return { m, piv, size, all, below, above, low, high, shape: shape(low, high, size, c.length), trend: trend(c, piv, m), scenarios: scenarios(below, above, size, price) };
}
/** Два сценария от ближайших уровней: вход у зоны, отмена за ней, цель у следующей */
export function scenarios(below, above, size, price) {
  const s = below[0], r = above[0], make = (dir, zone, next) => {
    if (!zone) return null; const entry = dir > 0 ? zone.hi : zone.lo, stop = dir > 0 ? zone.lo - 0.5 * size : zone.hi + 0.5 * size, target = next ? (dir > 0 ? next.lo : next.hi) : null, risk = Math.abs(entry - stop);
    const gain = target == null ? null : dir * (target - entry); return { dir, zone, entry, stop, target: gain > 0 ? target : null, ratio: gain > 0 && risk ? gain / risk : null };
  };
  return { long: make(1, s, r), short: make(-1, r, s), price };
}
