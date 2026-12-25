import { CandlestickSeries, createChart, HistogramSeries, LineSeries } from "lightweight-charts";
import { useEffect, useRef } from "react";
import { Drawing } from "../lib/draw.js";
import { digits, money } from "../lib/market.js";

const zone = -new Date().getTimezoneOffset() * 60, T = (t) => t + zone; // время показываем местное
const bar = (x) => ({ time: T(x.t), open: x.o, high: x.h, low: x.l, close: x.c });
// Объём в деньгах: у дешёвых монет штук бывает столько, что график их не принимает
const vol = (x) => ({ time: T(x.t), value: x.v * x.c, color: x.c >= x.o ? "rgba(77,232,255,0.12)" : "rgba(47,93,158,0.2)" });
const points = (c, v) => c.map((x, i) => (v[i] == null ? { time: T(x.t) } : { time: T(x.t), value: v[i] }));

/** График. bars: закрытые свечи, a: их разбор, tick: живая свеча */
export default function Chart({ id, bars, a, history, tick, show, focus, deal }) {
  const box = useRef(null), ref = useRef(null), seen = useRef("");
  useEffect(() => {
    const chart = createChart(box.current, { autoSize: true, layout: { background: { color: "transparent" }, textColor: "#7f9bc4", fontFamily: "Tektur, sans-serif", fontSize: 12, panes: { separatorColor: "rgba(77,232,255,0.2)" } }, grid: { vertLines: { visible: false }, horzLines: { visible: false } }, rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.16 } }, timeScale: { borderVisible: false, rightOffset: 12, timeVisible: true, secondsVisible: false }, crosshair: { mode: 0, vertLine: { color: "#4de8ff", labelBackgroundColor: "#12375a" }, horzLine: { color: "#4de8ff", labelBackgroundColor: "#12375a" } }, localization: { locale: "ru-RU", priceFormatter: money } });
    const candles = chart.addSeries(CandlestickSeries, { upColor: "#4de8ff", downColor: "#2f5d9e", borderVisible: false, wickUpColor: "#4de8ff", wickDownColor: "#4a7cc2", priceLineColor: "#e6f4ff" }), volume = chart.addSeries(HistogramSeries, { priceScaleId: "", lastValueVisible: false, priceLineVisible: false });
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.88, bottom: 0 } });
    const line = (color, pane) => chart.addSeries(LineSeries, { color, lineWidth: 1.5, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false }, pane), draw = new Drawing(); candles.attachPrimitive(draw);
    ref.current = { chart, candles, volume, fast: line("#e6f4ff"), slow: line("#7f9bc4"), draw, line }; document.fonts?.load("600 13px Tektur").then(() => draw.update?.());
    return () => chart.remove();
  }, []);
  useEffect(() => {
    const r = ref.current, d = digits(bars.at(-1).c), fresh = seen.current !== id; seen.current = id;
    r.candles.applyOptions({ priceFormat: { type: "price", precision: d, minMove: 10 ** -d } }); r.candles.setData(bars.map(bar)); r.volume.setData(bars.map(vol)); r.fast.setData(points(bars, a.m.fast)); r.slow.setData(points(bars, a.m.slow));
    if (fresh) { r.chart.priceScale("right").applyOptions({ autoScale: true }); const n = Math.min(bars.length, Math.max(70, Math.round(box.current.clientWidth / 6.5))); r.chart.timeScale().setVisibleLogicalRange({ from: bars.length - n, to: bars.length + 15 }); }
    r.draw.set({ length: bars.length, bars, levels: [...a.above.slice(0, 2), ...a.below.slice(0, 2)].map((l) => ({ ...l, key: l.price, text: money(l.price) })), low: a.low, high: a.high, signals: history?.list || [] }, fresh);
  }, [id, bars, a, history]);
  // Нанесли сделку: справа освобождаем место под подписи. Сняли: возвращаем как было
  const had = useRef(null);
  useEffect(() => {
    const r = ref.current, was = had.current, key = deal ? deal.id + id : ""; r.draw.setDeal(deal, !!deal && was !== key); if ((was || "") === key) return; had.current = key;
    const W = box.current.clientWidth, room = Math.min(270, W * 0.62), n = Math.min(bars.length, Math.max(40, Math.round((W - (deal ? room : 0)) / 6.5)), deal ? Math.max(40, bars.length - deal.i + 20, Math.round((W - room) / 6.5)) : Infinity);
    r.chart.priceScale("right").applyOptions({ autoScale: true }); r.chart.timeScale().setVisibleLogicalRange({ from: bars.length - n, to: bars.length + (deal ? (n * room) / (W - room) : 15) });
  }, [deal, id, bars]);
  useEffect(() => { if (tick && tick.t >= bars.at(-1).t) { ref.current.candles.update(bar(tick)); ref.current.volume.update(vol(tick)); } }, [tick, bars]);
  useEffect(() => { const r = ref.current; r.draw.show = show; r.draw.focus = focus; r.draw.update?.(); r.fast.applyOptions({ visible: !!show.averages }); r.slow.applyOptions({ visible: !!show.averages }); }, [show, focus]);
  useEffect(() => {
    if (!show.rsi) return; const r = ref.current, s = r.line("#4de8ff", 1); s.setData(points(bars, a.m.rsi)); s.applyOptions({ priceFormat: { type: "custom", formatter: (x) => x.toFixed(0), minMove: 1 }, autoscaleInfoProvider: () => ({ priceRange: { minValue: 15, maxValue: 85 } }) });
    for (const price of [30, 70]) s.createPriceLine({ price, color: "rgba(157,184,220,0.5)", lineWidth: 1, lineStyle: 2, axisLabelVisible: false }); r.chart.panes()[1]?.setHeight(110);
    return () => { try { r.chart.removeSeries(s); } catch { /* график уже закрыт */ } };
  }, [show.rsi, bars, a]);
  return <div className="chart" ref={box} role="img" aria-label="График цены с уровнями и линиями тренда" />;
}
