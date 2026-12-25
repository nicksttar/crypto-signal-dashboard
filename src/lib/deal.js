// Сигнал: варианты сделок с точными ценами, оценка надёжности по правилам и проверка, чем всё кончилось
import { RULES } from "./signals.js";
export const KIND = { bounce: "От уровня", breakout: "На пробой", now: "По рынку" };
const ORDER = ["15m", "1h", "4h", "1d", "1w"], round = (x) => Math.round(x * 2) / 2;

/** Собирает варианты от уровней. Цель должна давать хотя бы полтора риска, иначе берём следующий уровень */
export function options({ below, above, size, price }) {
  const out = [], add = (id, kind, dir, entry, stop, goals, zone) => {
    const risk = dir * (entry - stop); if (!(risk > 0) || entry <= 0 || stop <= 0) return;
    const far = goals.filter((g) => dir * (g - entry) > 0).sort((a, b) => dir * (a - b)), good = far.findIndex((g) => dir * (g - entry) >= 1.5 * risk), first = good >= 0 ? far[good] : entry + dir * RULES.reward * risk; if (first <= 0) return;
    const next = far.find((g) => dir * (g - first) > 0.5 * risk) ?? first + dir * risk, block = good > 0 || (good < 0 && far.length > 0);
    out.push({ id, kind, dir, entry, stop, target: first, target2: next > 0 ? next : null, ratio: (dir * (first - entry)) / risk, risk: risk / entry, zone, block });
  };
  const lo = above.map((l) => l.lo), hi = below.map((l) => l.hi), s = below[0], r = above[0], near = (l) => Math.abs(l.price - price) <= 6 * size;
  if (s && near(s)) { add("long_bounce", "bounce", 1, s.hi, s.lo - 0.5 * size, lo, s); add("short_breakout", "breakout", -1, s.lo - 0.25 * size, s.hi + 0.5 * size, hi.slice(1), s); add("long_now", "now", 1, price, s.lo - 0.5 * size, lo, s); }
  if (r && near(r)) { add("short_bounce", "bounce", -1, r.lo, r.hi + 0.5 * size, hi, r); add("long_breakout", "breakout", 1, r.hi + 0.25 * size, r.lo - 0.5 * size, lo.slice(1), r); add("short_now", "now", -1, price, r.hi + 0.5 * size, hi, r); }
  return out;
}

/** Надёжность от 0 до 10: старт 4 и понятные прибавки. Это мера совпадения факторов, а не вероятность */
export function rate(o, { trend, frames, tf, rsi, history, news = null }) {
  const f = [], add = (name, value, note) => f.push({ name, value, note }), older = (frames || []).filter((x) => x.dir != null && ORDER.indexOf(x.k) > ORDER.indexOf(tf)), sum = older.reduce((n, x) => n + x.dir, 0) * o.dir, h = o.kind === "now" ? history.total : history.types[o.kind];
  add("Тренд", trend.dir * o.dir * 1.5, trend.dir === 0 ? "рынок вбок" : trend.dir === o.dir ? "по тренду" : "против тренда");
  add("Старшие периоды", !older.length || !sum ? 0 : sum > 0 ? 1.5 : -1.5, !older.length ? "нет старших" : sum > 0 ? "согласны" : sum < 0 ? "против" : "без перевеса");
  const n = o.zone.touches.length; add("Уровень", n >= 4 ? 1 : n === 3 ? 0.5 : 0, `касаний: ${n}`);
  add("Прибыль к риску", (o.ratio >= 2 ? 1 : o.ratio >= 1.5 ? 0.5 : -1.5) - (o.block ? 1 : 0), o.block ? "на пути стоит уровень" : `${o.ratio.toFixed(1).replace(".", ",")} к 1`);
  const fit = trend.power == null ? 0 : o.kind === "bounce" ? (trend.weak ? 0.5 : trend.strong && trend.dir !== o.dir ? -1 : 0) : trend.strong ? 0.5 : trend.weak ? -0.5 : 0; add("Сила движения", fit, fit > 0 ? "подходит" : fit < 0 ? "мешает" : "нейтрально");
  const hot = rsi == null ? 0 : o.dir > 0 ? (rsi > 70 ? -1 : rsi < 35 ? 0.5 : 0) : rsi < 30 ? -1 : rsi > 65 ? 0.5 : 0; add("RSI", hot, hot < 0 ? "движение перегрето" : hot > 0 ? "есть запас хода" : "нейтрально");
  const enough = h.n >= 15; add("История сигналов", !enough ? 0 : h.mean > 0.1 ? 1 : h.mean < -0.1 ? -1.5 : 0, !enough ? "мало сделок" : `в плюс ${h.wins} из ${h.n}`);
  if (news != null) add("Новости", o.dir * news, news === 0 ? "нейтральны" : Math.sign(news) === o.dir ? "помогают" : "против");
  const raw = 4 + f.reduce((a, x) => a + x.value, 0), cap = enough && h.mean < -0.1 ? 5 : 10; return { score: Math.round(Math.max(0, Math.min(cap, raw))), raw, factors: f.map((x) => ({ ...x, value: round(x.value) })), capped: raw > cap && cap < 10 };
}
/** Насколько рискованная сама сделка */
export function danger(o, { trend, history, mood }) {
  const h = o.kind === "now" ? history.total : history.types[o.kind], p = (trend.dir === -o.dir ? 1 : 0) + (trend.strong && trend.dir !== o.dir ? 1 : 0) + (o.risk > 0.04 ? 1 : 0) + (o.risk > 0.08 ? 1 : 0) + (o.block || o.ratio < 1.5 ? 1 : 0) + (h.n >= 15 && h.mean < -0.1 ? 1 : 0) + (mood != null && (mood <= 20 || mood >= 80) ? 1 : 0);
  return p <= 1 ? "низкий" : p === 2 ? "средний" : "высокий";
}
/** Какую долю депозита взять, чтобы на стопе потерять 1% */
export const share = (o) => Math.min(1, 0.01 / o.risk);
export const strength = (n) => (n >= 7 ? "сильный" : n >= 5 ? "средний" : "слабый");

/** Достаёт ответ ИИ. Всё, что не по форме, отбрасываем */
export function read(text, ids, count) {
  let j; try { j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); } catch { return null; }
  if (!j || typeof j !== "object" || !(j.choice === "wait" || ids.includes(j.choice))) return null; const news = Number(j.news);
  return { choice: j.choice, news: Number.isFinite(news) ? Math.max(-2, Math.min(2, news)) : 0, text: String(j.text || "").slice(0, 1200), cancel: String(j.cancel || "").slice(0, 300), headlines: (Array.isArray(j.headlines) ? j.headlines : []).filter((x) => Number.isInteger(x?.n) && x.n >= 1 && x.n <= count).slice(0, 6).map((x) => ({ n: x.n, effect: Math.sign(Number(x.effect) || 0), why: String(x.why || "").slice(0, 120) })) };
}

export const WAIT = 12;
/** Чем кончился сигнал: свечи после него. Стоп и цель в одной свече считаются стопом */
export function settle(s, bars) {
  // Свеча, внутри которой выдан сигнал: считаем только новые края, старые были до него
  const after = bars.filter((x) => x.t > s.bar).flatMap((x) => (!s.at || x.t * 1000 >= s.at ? [x] : s.h0 == null ? [] : [{ ...x, h: x.h > s.h0 ? x.h : s.p0, l: x.l < s.l0 ? x.l : s.p0 }])); let filled = s.kind === "now", at = filled ? s.bar : null;
  for (const [i, x] of after.entries()) {
    if (!filled) {
      const touch = s.kind === "breakout" ? (s.dir > 0 ? x.h >= s.entry : x.l <= s.entry) : s.dir > 0 ? x.l <= s.entry : x.h >= s.entry; if (!touch) { if (s.dir > 0 ? x.h >= s.target : x.l <= s.target) return { state: "missed" }; if (i + 1 >= WAIT) return { state: "expired" }; continue; } filled = true; at = x.t;
      if (s.dir > 0 ? x.l <= s.stop : x.h >= s.stop) return { state: "stop", r: -1, at }; continue;
    }
    if (s.dir > 0 ? x.l <= s.stop : x.h >= s.stop) return { state: "stop", r: -1, at }; if (s.dir > 0 ? x.h >= s.target : x.l <= s.target) return { state: "target", r: s.ratio, at };
  }
  return { state: filled ? "open" : "waiting", at };
}
