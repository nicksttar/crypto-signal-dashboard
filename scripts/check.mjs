// Проверка расчётов: npm test. Индикаторы сверяются с независимой библиотекой technicalindicators
import TI from "technicalindicators";
import { analyse, levels, measure, pivots, structure, trendline } from "../src/lib/analysis.js";
import { adx, atr, ema, rsi } from "../src/lib/indicators.js";
import { options, rate, read, settle, share } from "../src/lib/deal.js";
import { about, parse } from "../server/news.js";
import { history, outcome, signals } from "../src/lib/signals.js";
let bad = 0;
const check = (name, ok, info = "") => { if (!ok) bad++; console.log(ok ? "совпало:" : "НЕ СОВПАЛО:", name, ok ? "" : info); };
export function market(seed, n = 700, drift = 0) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), g = () => Math.sqrt(-2 * Math.log(r() || 0.5)) * Math.cos(6.283 * r()); let p = 100; const c = [];
  for (let i = 0; i < n; i++) { const o = p; let h = o, l = o; for (let k = 0; k < 8; k++) { p *= 1 + 0.004 * g() + drift / 8; h = Math.max(h, p); l = Math.min(l, p); } c.push({ t: 1.7e9 + i * 3600, o, h, l, c: p, v: 100 * (0.5 + r()) }); }
  return c;
}
const c = market(42), close = c.map((x) => x.c), high = c.map((x) => x.h), low = c.map((x) => x.l), tail = (a, k = 200) => a.slice(-k), near = (a, b, e = 0.006) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= e * Math.max(1, Math.abs(b[i])));
check("EMA 50", near(tail(ema(close, 50)), tail(TI.EMA.calculate({ period: 50, values: close })), 1e-6));
check("RSI 14", near(tail(rsi(close)), tail(TI.RSI.calculate({ period: 14, values: close })), 1e-3));
check("ATR 14", near(tail(atr(c)), tail(TI.ATR.calculate({ period: 14, high, low, close })), 1e-3));
check("ADX 14", near(tail(adx(c)), tail(TI.ADX.calculate({ period: 14, high, low, close }).map((x) => x.adx)), 0.01), JSON.stringify([adx(c).at(-1), TI.ADX.calculate({ period: 14, high, low, close }).at(-1).adx]));

// График с заранее известными уровнями: ходит между 100 и 110
const wave = Array.from({ length: 400 }, (_, i) => { const f = (k) => 105 + 5 * Math.sin((k / 40) * 2 * Math.PI) + 0.15 * Math.sin(k * 1.7); const o = f(i), e = f(i + 1); return { t: i * 3600, o, c: e, h: Math.max(o, e) + 0.1, l: Math.min(o, e) - 0.1, v: 100 }; });
const w = analyse(wave); check("находит поддержку у 100 и сопротивление у 110", w.below.some((l) => Math.abs(l.price - 100) < 0.5) && w.above.some((l) => Math.abs(l.price - 110) < 0.5), JSON.stringify([w.below.map((x) => x.price), w.above.map((x) => x.price)]));
check("в боковике тренда нет", w.trend.dir === 0, JSON.stringify(w.trend.votes));
// Наклонный канал: линия по впадинам растёт на 0.1 за свечу
const chan = wave.map((x, i) => ({ ...x, o: x.o + i * 0.1, h: x.h + i * 0.1, l: x.l + i * 0.1, c: x.c + i * 0.1 })), h = analyse(chan);
check("наклон линии тренда", h.low && Math.abs(h.low.k - 0.1) < 0.01 && h.low.touches.length >= 3 && h.high && Math.abs(h.high.k - 0.1) < 0.01, JSON.stringify([h.low?.k, h.high?.k]));
check("канал вверх и тренд вверх", h.shape === "up" && h.trend.dir === 1, JSON.stringify([h.shape, h.trend.votes]));
const down = chan.map((x) => ({ ...x, o: 300 - x.o, h: 300 - x.l, l: 300 - x.h, c: 300 - x.c })), d = analyse(down);
check("зеркальный график даёт зеркальный ответ", d.shape === "down" && d.trend.dir === -1 && Math.abs(d.high.k + h.low.k) < 1e-9);
const cut = chan.map((x, i) => (i < 397 ? x : { ...x, c: x.c - 9, l: x.l - 9 })); check("пробитая линия помечается", trendline(cut, pivots(cut), measure(cut).atr, "l")?.broken === true);

// Главное: прошлые сигналы не меняются, когда приходят новые свечи
let same = true, count = 0;
for (const seed of [1, 7, 42, 99]) { const x = market(seed), full = signals(x); count += full.length; for (const n of [400, 517, 633]) if (JSON.stringify(signals(x.slice(0, n))) !== JSON.stringify(full.filter((s) => s.i < n))) same = false; }
check(`сигналы не подглядывают в будущее (${count} шт.)`, same && count > 40);
const flat = (o, hh, l, cc) => ({ t: 0, o, h: hh, l, c: cc, v: 1 }), one = outcome([flat(100, 100, 100, 100), flat(100, 101, 99.5, 101), flat(101, 104.5, 100, 104)], { i: 0, dir: 1, stop: 98 }), both = outcome([flat(100, 100, 100, 100), flat(100, 105, 97, 100)], { i: 0, dir: 1, stop: 98 });
check("цель это два риска минус комиссия", one.state === "target" && Math.abs(one.r - (4 - 0.001 * 204) / 2) < 1e-9, one.r); check("цель и стоп в одной свече считаются стопом", both.state === "stop" && both.r < -1);
// На случайном графике преимущества быть не может
let sum = 0, n = 0; for (let s = 1; s <= 40; s++) { const x = market(s * 97, 1000); for (const q of signals(x).map((y) => outcome(x, y))) if (q.r !== undefined) { sum += q.r; n++; } }
console.log(`случайные графики: ${n} сделок, в среднем ${(sum / n).toFixed(3)} риска`); check("на случайных данных прибыли нет", sum / n < 0.05);
// Цены ниже нуля (линия или стоп ушли за край) раньше роняли страницу
{ const m = await import("../src/lib/market.js"), w = await import("../src/lib/words.js"); let safe = true; for (const p of [-0.0123, -55, 0, 1e-12, NaN, undefined, 70000]) try { m.money(p); } catch { safe = false; } check("любая цена печатается без сбоя", safe && w.plan({ dir: 1, entry: 0.1, stop: -0.02, target: 0.3, ratio: 1.6 }) === null); }
// Сигнал
let fine = true, scores = [], made = 0;
for (let k = 1; k <= 30; k++) { const x = market(k * 31, 800, k % 3 ? 0 : 0.001), a = analyse(x), hs = history(x), price = x.at(-1).c; for (const o of options({ ...a, price })) { made++; const r = rate(o, { trend: a.trend, frames: [{ k: "1d", dir: 1 }], tf: "4h", rsi: a.m.rsi.at(-1), history: hs, news: 2 }); scores.push(r.score); if (!(o.dir * (o.entry - o.stop) > 0 && o.dir * (o.target - o.entry) > 0 && o.ratio >= 1.49 && r.score >= 0 && r.score <= 10 && share(o) <= 1 && Math.abs(share(o) * o.risk) <= 0.0100001)) fine = false; } }
check(`у всех вариантов стоп и цель по правильные стороны, оценка от 0 до 10 (${made} шт., от ${Math.min(...scores)} до ${Math.max(...scores)})`, fine && made > 50);
const zone = { touches: [1, 2, 3, 4] }, o1 = { kind: "bounce", dir: 1, ratio: 2, risk: 0.02, zone, block: false }, env = (dir, mean) => ({ trend: { dir, power: 30, strong: true, weak: false }, frames: [{ k: "1d", dir }], tf: "4h", rsi: 50, history: { types: { bounce: { n: 30, wins: 10, mean } }, total: { n: 0 } } });
check("по тренду оценка выше, чем против", rate(o1, env(1, 0.3)).score === 10 && rate(o1, env(-1, 0.3)).score < 4, JSON.stringify([rate(o1, env(1, 0.3)).score, rate(o1, env(-1, 0.3)).score])); check("убыточная история не даёт больше 5", rate(o1, env(1, -0.3)).score <= 5);
check("новости двигают оценку в сторону сделки", rate(o1, { ...env(0, 0), news: 2 }).raw - rate(o1, { ...env(0, 0), news: -2 }).raw === 4 && rate({ ...o1, dir: -1 }, { ...env(0, 0), news: 2 }).raw < rate({ ...o1, dir: -1 }, env(0, 0)).raw);
check("ответ ИИ читается даже с лишним текстом, а чужой выбор отбрасывается", read('Вот:\n```json\n{"choice":"long_now","news":9,"headlines":[{"n":1,"effect":1,"why":"a"},{"n":99}],"text":"t"}\n```', ["long_now"], 3).news === 2 && read('{"choice":"long_now","news":0,"headlines":[{"n":99}]}', ["long_now"], 3).headlines.length === 0 && read('{"choice":"buy_all"}', ["long_now"], 3) === null && read("нет", [], 0) === null);
const z = (t, hh, l) => ({ t, h: hh, l }), sg = { bar: 0, kind: "bounce", dir: 1, entry: 100, stop: 98, target: 104, ratio: 2 };
check("итог сигнала: цель, стоп, не дошла, ждёт", settle(sg, [z(1, 103, 99.5), z(2, 104.2, 101)]).state === "target" && settle(sg, [z(1, 103, 97)]).state === "stop" && settle(sg, [z(1, 104.5, 101)]).state === "missed" && settle(sg, [z(1, 103, 101)]).state === "waiting");
const rss = parse('<rss><item><title>Solana &amp; friends rally</title><link><![CDATA[https://a.b/c]]></link><pubDate>Thu, 24 Dec 2026 18:00:00 +0000</pubDate><description><![CDATA[<p>x</p>]]></description></item><item><title>One stop for DeFi</title><link>javascript:alert(1)</link><pubDate>Thu, 24 Dec 2026 18:00:00 +0000</pubDate></item></rss>', "S");
check("новости читаются, монета узнаётся, опасные ссылки выброшены", rss.length === 2 && rss[0].title === "Solana & friends rally" && rss[0].link === "https://a.b/c" && rss[1].link === null && about("SOL", rss[0]) && !about("OP", rss[1]) && !about("BTC", rss[0]));
// Деньги
const { profit, parse: amount } = await import("../src/lib/profit.js"), B = { symbol: "BTCUSDT", dir: 1, entry: 50000, stop: 49000, target: 52000 }, p10 = profit(B, 1000, 10), about2 = (a, b) => Math.abs(a - b) < 0.01;
check("ликвидация сходится с примером калькулятора Bitsgap для Binance", about2(p10.liq, 45180.72), p10.liq);
check("профит: 1000 $ с плечом 10, цена +4%", about2(p10.target.money, 400 - 5 - 5.2) && about2(p10.stop.money, -200 - 5 - 4.9));
check("шорт зеркален, ликвидация выше входа", about2(profit({ ...B, dir: -1, stop: 51000, target: 48000 }, 1000, 10).target.money, 400 - 5 - 4.8) && profit({ ...B, dir: -1, stop: 51000, target: 48000 }, 1000, 10).liq > 50000);
check("покупка без плеча: комиссия спота, ликвидации нет", about2(profit(B, 1000, 1).target.money, 40 - 1 - 1.04) && profit(B, 1000, 1).liq === null);
check("ликвидация раньше стопа забирает всю сумму, но не больше", profit(B, 1000, 100).dead && profit(B, 1000, 100).stop.money === -1000 && profit(B, 1000, 100).at(100).money === -1000);
check("сумму можно писать с пробелом и запятой", amount("1 500,5") === 1500.5 && amount("abc") === null && amount("-5") === null);
const mid = { ...sg, kind: "now", at: 1500, p0: 100, h0: 105, l0: 97 };
check("движение до сигнала не засчитывается, а новое в той же свече засчитывается", settle(mid, [z(1, 105, 97)]).state === "open" && settle(mid, [z(1, 105.5, 97)]).state === "target" && settle(mid, [z(1, 105, 96)]).state === "stop");
process.exit(bad ? 1 : 0);
