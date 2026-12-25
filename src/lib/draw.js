// Рисует разбор поверх свечей: зоны, линии, засечки касаний. Линии прочерчиваются слева направо
const INK = { support: "55,245,176", resistance: "255,92,138", line: "255,200,87" }, FONT = "Tektur, sans-serif";
export class Drawing {
  constructor() { this.data = null; this.show = {}; this.focus = null; this.p = 1; this.q = 1; this.plan = null; this.views = [{ zOrder: () => "bottom", renderer: () => ({ draw: (t) => t.useMediaCoordinateSpace((s) => this.paint(s, false)) }) }, { zOrder: () => "top", renderer: () => ({ draw: (t) => t.useMediaCoordinateSpace((s) => this.paint(s, true)) }) }]; }
  attached({ chart, series, requestUpdate }) { this.chart = chart; this.series = series; this.update = requestUpdate; }
  detached() { cancelAnimationFrame(this.frame); cancelAnimationFrame(this.dframe); }
  updateAllViews() {}
  paneViews() { return this.views; }
  set(data, animate) {
    this.data = data; cancelAnimationFrame(this.frame);
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { this.p = 1; return this.update?.(); }
    const start = performance.now(); this.p = 0; const step = (now) => { this.p = Math.min(1, (now - start) / 1500); this.update?.(); if (this.p < 1) this.frame = requestAnimationFrame(step); }; this.frame = requestAnimationFrame(step);
  }
  setDeal(plan, animate) {
    this.plan = plan; cancelAnimationFrame(this.dframe); if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) { this.q = 1; return this.update?.(); }
    const start = performance.now(); this.q = 0; const step = (now) => { this.q = Math.min(1, (now - start) / 1100); this.update?.(); if (this.q < 1) this.dframe = requestAnimationFrame(step); }; this.dframe = requestAnimationFrame(step);
  }
  /** Чтобы вход, стоп и цели всегда попадали в кадр */
  autoscaleInfo() { if (!this.plan) return null; const p = this.plan.rows.map((r) => r.p); return { priceRange: { minValue: Math.min(...p), maxValue: Math.max(...p) }, margins: { above: 56, below: 12 } }; }
  /** Сделка: зелёная зона до целей, красная до стопа, у каждой линии цена и деньги */
  deal(g, W, H, X, Y, top) {
    const s = this.plan, q = 1 - (1 - this.q) ** 3, x = Math.max(0, X(s.i) ?? 0), get = (k) => { const r = s.rows.find((v) => v.kind === k); return r && Y(r.p); }, e = get("entry"), x1 = x + (W - x) * q; if (e == null) return; g.globalAlpha = 1;
    const color = { entry: "230,244,255", target: INK.support, target2: INK.support, stop: INK.resistance };
    if (!top) {
      for (const [k, from, alpha] of [["target", "entry", 0.16], ["target2", "target", 0.07], ["stop", "entry", 0.16]]) { const y = get(k), y0 = get(from); if (y == null) continue; g.fillStyle = `rgba(${color[k]},${alpha})`; g.fillRect(x, Math.min(y0, y0 + (y - y0) * q), W - x, Math.abs(y - y0) * q); }
      for (const r of s.rows) { const y = Y(r.p); g.strokeStyle = `rgb(${color[r.kind]})`; g.lineWidth = r.kind === "entry" ? 2 : 1.25; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y); g.stroke(); } return;
    }
    if (this.q < 0.45) return; g.globalAlpha = Math.min(1, (this.q - 0.45) / 0.3); g.textBaseline = "middle"; const big = W > 420 ? 14 : 12, gap = big + 9, right = W - 8;
    // Подписи над линиями, раздвигаем, чтобы не слипались
    const list = s.rows.map((r) => ({ ...r, y: Y(r.p) - gap / 2 - 1 })).sort((a, b) => a.y - b.y); for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + gap); const over = list.at(-1).y - (H - gap / 2); if (over > 0) { list.at(-1).y -= over; for (let i = list.length - 2; i >= 0; i--) list[i].y = Math.min(list[i].y, list[i + 1].y - gap); }
    for (const r of list) {
      g.font = `600 ${big}px ${FONT}`; const m = r.more ? g.measureText(r.more).width + 10 : 0, w = g.measureText(r.text).width; g.fillStyle = "rgba(5,10,20,0.86)"; g.fillRect(right - m - w - 6, r.y - gap / 2 + 1, m + w + 12, gap - 2);
      g.textAlign = "right"; g.fillStyle = `rgb(${color[r.kind]})`; if (r.more) g.fillText(r.more, right, r.y); g.fillStyle = "#e6f4ff"; g.fillText(r.text, right - m, r.y);
    }
    const ends = s.rows.map((r) => Y(r.p)), y = Math.max(gap, Math.min(...ends, list[0].y - gap / 2) - gap / 2 - 2); g.font = `700 ${big + 3}px ${FONT}`; g.textAlign = "right"; const w = g.measureText(s.title).width; g.fillStyle = "rgba(5,10,20,0.86)"; g.fillRect(right - w - 6, y - gap / 2 - 1, w + 12, gap + 1); g.fillStyle = `rgb(${s.dir > 0 ? INK.support : INK.resistance})`; g.fillText(s.title, right, y);
  }
  paint({ context: g, mediaSize: { width: W, height: H } }, top) {
    const d = this.data; if (!d || !this.chart) return; const deal = this.plan, ts = this.chart.timeScale(), X = (i) => ts.logicalToCoordinate(i), Y = (p) => this.series.priceToCoordinate(p), ease = (a, b) => { const t = Math.max(0, Math.min(1, (this.p - a) / (b - a))); return 1 - (1 - t) ** 3; };
    g.save(); g.lineCap = "round"; if (deal) g.globalAlpha = 0.3; // сделка главная, остальное приглушаем
    if (this.show.levels) d.levels.forEach((l, k) => {
      const y = Y(l.price), y1 = Y(l.hi), y2 = Y(l.lo); if (y == null) return; const x0 = Math.max(0, X(l.touches[0].i) ?? 0), part = ease(0.06 * k, 0.45 + 0.06 * k), x1 = x0 + (W - x0) * part, ink = INK[l.side], on = this.focus === l.key; if (!part) return;
      if (!top) { const h = Math.max(4, y2 - y1), grad = g.createLinearGradient(x0, 0, W, 0); grad.addColorStop(0, `rgba(${ink},${on ? 0.16 : 0.05})`); grad.addColorStop(1, `rgba(${ink},${on ? 0.4 : 0.2})`); g.fillStyle = grad; g.fillRect(x0, (y1 + y2) / 2 - h / 2, x1 - x0, h); g.strokeStyle = `rgba(${ink},${on ? 1 : 0.8})`; g.lineWidth = on ? 2 : 1; g.shadowColor = `rgb(${ink})`; g.shadowBlur = on ? 14 : 0; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.shadowBlur = 0; }
      else { g.fillStyle = `rgb(${ink})`; for (const t of l.touches) { const x = X(t.i), ty = Y(t.price); if (x == null || x > x1 || x < 0) continue; g.beginPath(); g.moveTo(x, ty); const s = t.kind === "h" ? -1 : 1; g.lineTo(x - 4, ty + s * 7); g.lineTo(x + 4, ty + s * 7); g.fill(); } }
    });
    if (this.show.lines && top) [d.low, d.high].forEach((l, k) => {
      if (!l) return; const part = ease(0.4 + 0.15 * k, 0.8 + 0.15 * k); if (!part) return; const end = d.length + 9, i1 = l.start + (end - l.start) * part, at = (i) => Y(l.price + l.k * (i - l.start)), x0 = X(l.start), x1 = X(i1); if (x0 == null || x1 == null) return;
      g.strokeStyle = `rgba(${INK.line},${l.broken ? 0.45 : 1})`; g.lineWidth = 2; g.setLineDash(l.touches.length < 3 || l.broken ? [7, 6] : []); g.shadowColor = `rgb(${INK.line})`; g.shadowBlur = 0; g.beginPath(); g.moveTo(x0, at(l.start)); g.lineTo(x1, at(i1)); g.stroke(); g.shadowBlur = 0; g.setLineDash([]); g.fillStyle = "#050a14"; g.lineWidth = 1.75;
      for (const t of l.touches) { if (t.i > i1) continue; g.beginPath(); g.arc(X(t.i), Y(t.price), 3.75, 0, 7); g.fill(); g.stroke(); }
    });
    if (this.show.signals && top && this.p > 0.8) for (const s of d.signals) { const x = X(s.i), b = d.bars[s.i]; if (x == null || x < 0 || x > W || !b) continue; const y = Y(s.dir > 0 ? b.l : b.h) + s.dir * 16; g.fillStyle = "#e6f4ff"; g.globalAlpha = s.r === undefined ? 1 : s.r > 0 ? 0.95 : 0.4; g.beginPath(); g.moveTo(x, y - s.dir * 6); g.lineTo(x - 6, y + s.dir * 5); g.lineTo(x + 6, y + s.dir * 5); g.fill(); g.globalAlpha = 1; }
    if (deal) this.deal(g, W, H, X, Y, top);
    if (this.show.levels && top && !deal && this.p > 0.5) {
      // Подписи у правого края, раздвигаем, чтобы не слипались
      g.globalAlpha = ease(0.5, 0.8); g.font = `600 13px ${FONT}`; g.textAlign = "right"; g.textBaseline = "bottom"; let last = -99;
      for (const l of [...d.levels].sort((a, b) => b.price - a.price)) { const y = Y(l.price); if (y == null || y < 16 || y > H - 4) continue; const top = Y(l.hi), ty = Math.max(Math.min(top, y) - 3, last + 16); if (ty > y + 24) continue; last = ty; const w = g.measureText(l.text).width; g.fillStyle = "rgba(5,10,20,0.82)"; g.fillRect(W - w - 12, ty - 15, w + 8, 16); g.fillStyle = `rgb(${INK[l.side]})`; g.fillText(l.text, W - 8, ty); }
    }
    g.restore();
  }
}
