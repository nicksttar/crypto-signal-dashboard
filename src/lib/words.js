// Разбор словами: только то, что посчитано
import { money, percent } from "./market.js";
import { RULES, TYPES } from "./signals.js";
export const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return `${n} ${x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c}`; };
export const touches = (n) => plural(n, "касание", "касания", "касаний");
export const DIR = { 1: "вверх", 0: "вбок", [-1]: "вниз" };
const num = (x, d = 1) => x.toFixed(d).replace(".", ",").replace("-", "−");
export function headline(t) { return t.dir ? `Тренд ${DIR[t.dir]}` : "Боковик"; }
export function reasons(t) {
  const { structure: s, place: p, tilt } = t.votes;
  return [s > 0 ? "Вершины и впадины растут" : s < 0 ? "Вершины и впадины снижаются" : "Вершины и впадины не дают ясного порядка", p > 0 ? "цена выше обеих средних" : p < 0 ? "цена ниже обеих средних" : "цена запуталась между средними", tilt > 0 ? "средняя смотрит вверх" : tilt < 0 ? "средняя смотрит вниз" : "средняя почти ровная"].join(", ") + ".";
}
export const force = (t) => (t.power == null ? "" : `Сила ${Math.round(t.power)} из 100, ${t.strong ? "движение уверенное" : t.weak ? "рынок топчется" : "движение среднее"}.`);
const SHAPE = { up: "Линии идут параллельно вверх: восходящий канал.", down: "Линии идут параллельно вниз: нисходящий канал.", flat: "Линии почти ровные: цена зажата в коридоре.", narrow: "Линии сходятся: диапазон сжимается, выход может быть резким.", wide: "Линии расходятся: размах растёт." };
export function drawing(a) {
  if (a.shape) return SHAPE[a.shape]; const one = a.low || a.high; if (!one) return "Чистой линии тренда сейчас нет.";
  const l = a.low && a.high ? (a.low.touches.length >= a.high.touches.length ? a.low : a.high) : one; if (l.broken) return `Линия ${l.kind === "l" ? "снизу" : "сверху"} только что пробита.`;
  return `Линия тренда ${l.kind === "l" ? "держит цену снизу" : "давит на цену сверху"}, ${touches(l.touches.length)}${l.touches.length < 3 ? ", пока черновая" : ""}.`;
}
export function plan(s) {
  if (!s || s.stop <= 0 || s.entry <= 0) return null; const up = s.dir > 0, name = up ? "Отскок вверх" : "Отскок вниз";
  return { name, stop: money(s.stop), entry: money(s.entry), target: s.target > 0 && money(s.target), ratio: s.ratio && num(s.ratio), poor: s.ratio != null && s.ratio < 1.5 };
}
export const ago = (n) => (n === 0 ? "на последней свече" : `${plural(n, "свечу", "свечи", "свечей")} назад`);
export const score = (x) => (x == null ? "нет сделок" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(2).replace(".", ",")}`);

export function facts({ symbol, tfName, a, h, price, frames, c }) {
  const lv = (l) => `${money(l.price)} (зона ${money(l.lo)}–${money(l.hi)}, ${touches(l.touches.length)}, ${percent((l.price / price - 1) * 100)} от цены${l.flip ? ", уровень был и поддержкой, и сопротивлением" : ""})`, last = c.length - 1, m = a.m;
  const ln = (l) => l && l.now > 0 && `${l.kind === "l" ? "снизу" : "сверху"}: сейчас проходит через ${money(l.now)}, наклон ${l.slope > 0 ? "вверх" : l.slope < 0 ? "вниз" : "ровный"}, ${touches(l.touches.length)}${l.broken ? ", только что пробита" : ""}`, sc = (s, n) => { const p = plan(s); return p && `${n}: вход около ${p.entry}, отмена ${p.stop}, цель ${p.target || "не видна"}${p.ratio ? `, риск к прибыли 1 к ${p.ratio}` : ""}`; };
  const recent = h.list.filter((s) => last - s.i <= 20).slice(-3).map((s) => `${TYPES[s.type][0]}, ${s.dir > 0 ? "вверх" : "вниз"}, ${ago(last - s.i)}`);
  return ["Данные графика. Всё посчитано программой по закрытым свечам Binance.", `Пара ${symbol}, одна свеча: ${tfName}. Цена сейчас: ${money(price)}.`, `${headline(a.trend)}. ${reasons(a.trend)} ${force(a.trend)}`, frames && `Тренд на других периодах: ${frames.map((f) => `${f.name} ${f.dir == null ? "нет данных" : DIR[f.dir]}`).join(", ")}.`,
    `RSI 14: ${m.rsi[last] == null ? "нет" : num(m.rsi[last])}. ATR 14: ${money(a.size)}. EMA 50: ${m.fast[last] == null ? "нет" : money(m.fast[last])}. EMA 200: ${m.slow[last] == null ? "нет" : money(m.slow[last])}.`, `Сопротивления: ${a.above.map(lv).join("; ") || "рядом нет"}.`, `Поддержки: ${a.below.map(lv).join("; ") || "рядом нет"}.`, `Линии тренда: ${[ln(a.low), ln(a.high)].filter(Boolean).join("; ") || "нет"}. ${a.shape ? SHAPE[a.shape] : ""}`,
    `Сценарии: ${[sc(a.scenarios.long, "вверх от поддержки"), sc(a.scenarios.short, "вниз от сопротивления")].filter(Boolean).join("; ") || "нет"}.`, `Последние сигналы: ${recent.join("; ") || "свежих нет"}.`,
    `Проверка сигналов на этой же истории (${c.length} свечей, цель ${RULES.reward} риска, комиссия учтена): ${h.total.n ? `${plural(h.total.n, "сделка", "сделки", "сделок")}, в плюс ${h.total.wins}, в среднем ${score(h.total.mean)} риска на сделку` : "сделок не было"}.`,
    `Последние 24 свечи (открытие, максимум, минимум, закрытие): ${c.slice(-24).map((x) => [x.o, x.h, x.l, x.c].map((v) => +v.toPrecision(7)).join("/")).join(" ")}`].filter(Boolean).join("\n");
}
