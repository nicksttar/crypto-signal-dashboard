// Индикаторы в их общепринятом виде: EMA начинается с простой средней, RSI, ATR и ADX сглажены по Уайлдеру.
// Свеча: { t: время в секундах, o, h, l, c, v }
export function ema(values, n) {
  const out = Array(values.length).fill(null); if (values.length < n) return out;
  let e = values.slice(0, n).reduce((a, b) => a + b, 0) / n; out[n - 1] = e; const k = 2 / (n + 1);
  for (let i = n; i < values.length; i++) out[i] = e = values[i] * k + e * (1 - k);
  return out;
}
export function rsi(values, n = 14) {
  const out = Array(values.length).fill(null); if (values.length <= n) return out;
  let up = 0, down = 0; for (let i = 1; i <= n; i++) { const d = values[i] - values[i - 1]; if (d > 0) up += d; else down -= d; }
  up /= n; down /= n; const val = () => (down === 0 ? (up === 0 ? 50 : 100) : 100 - 100 / (1 + up / down)); out[n] = val();
  for (let i = n + 1; i < values.length; i++) { const d = values[i] - values[i - 1]; up = (up * (n - 1) + Math.max(d, 0)) / n; down = (down * (n - 1) + Math.max(-d, 0)) / n; out[i] = val(); }
  return out;
}
const range = (c, i) => Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c));
export function atr(c, n = 14) {
  const out = Array(c.length).fill(null); if (c.length <= n) return out;
  let a = 0; for (let i = 1; i <= n; i++) a += range(c, i); out[n] = a /= n;
  for (let i = n + 1; i < c.length; i++) out[i] = a = (a * (n - 1) + range(c, i)) / n;
  return out;
}
/** Сила тренда: выше 25 тренд есть, ниже 20 рынок топчется */
export function adx(c, n = 14) {
  const out = Array(c.length).fill(null); if (c.length <= 2 * n) return out;
  let tr = 0, plus = 0, minus = 0, sum = 0, a = null;
  for (let i = 1; i < c.length; i++) {
    const up = c[i].h - c[i - 1].h, down = c[i - 1].l - c[i].l, p = up > down && up > 0 ? up : 0, m = down > up && down > 0 ? down : 0, r = range(c, i);
    if (i <= n) { tr += r; plus += p; minus += m; } else { tr += r - tr / n; plus += p - plus / n; minus += m - minus / n; }
    if (i < n) continue;
    const pd = tr ? plus / tr : 0, md = tr ? minus / tr : 0, dx = pd + md ? (100 * Math.abs(pd - md)) / (pd + md) : 0;
    if (i < 2 * n) { sum += dx; if (i === 2 * n - 1) out[i] = a = sum / n; } else out[i] = a = (a * (n - 1) + dx) / n;
  }
  return out;
}
export function average(values, n) { const out = Array(values.length).fill(null); let s = 0; for (let i = 0; i < values.length; i++) { s += values[i]; if (i >= n) s -= values[i - n]; if (i >= n - 1) out[i] = s / n; } return out; }
