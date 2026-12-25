import { useEffect, useRef, useState } from "react";
import { danger, KIND, options, rate, read, share, strength } from "../lib/deal.js";
import { base, money, percent } from "../lib/market.js";
import { ask } from "../lib/store.js";
import { NAME } from "./Settings.jsx";
import Gauge from "./Gauge.jsx";
import Profit from "./Profit.jsx";

const num = (x) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${String(Math.abs(x)).replace(".", ",")}`, SIDE = { 1: "Лонг", [-1]: "Шорт" };
const when = (t) => { const h = (Date.now() - t) / 3600000; return h < 1 ? "только что" : h < 24 ? `${Math.round(h)} ч назад` : `${Math.round(h / 24)} дн назад`; };
const MOOD = (m) => (m <= 24 ? "сильный страх" : m <= 44 ? "страх" : m <= 55 ? "нейтрально" : m <= 75 ? "жадность" : "сильная жадность");
const ENTRY = { bounce: ", когда цена дойдёт до уровня", breakout: ", когда цена пробьёт уровень", now: " сразу, по текущей цене" };

/** Собирает сигнал по шагам: новости, варианты, ИИ. ready: уже готовый сигнал, тогда просто показываем */
export default function Signal({ env, ready, done, close, settings, pin, setPin, bet, setBet }) {
  const box = useRef(null), [step, setStep] = useState(ready ? 3 : 0), [s, setS] = useState(ready || null), [error, setError] = useState(""), [turn, setTurn] = useState(0), stop = useRef(null), [calc, setCalc] = useState(false);
  useEffect(() => { box.current.showModal(); }, []);
  useEffect(() => {
    if (ready && !turn) return; const c = (stop.current = new AbortController()); setStep(0); setS(null); setError(""); setCalc(false); const { symbol, a, h, tf, frames, price, facts, bar, tick } = env, coin = base(symbol);
    (async () => {
      const got = await ask(`news?coin=${coin}`).catch(() => ({ items: [], mood: null, failed: true })); if (c.signal.aborted) return; setStep(1);
      const about = { trend: a.trend, frames, tf, rsi: a.m.rsi.at(-1), history: h }, list = options({ ...a, price }); if (!list.length) throw new Error("Рядом нет уровней, от которых можно посчитать вход и стоп. Попробуй другой период.");
      const plain = list.map((o) => ({ o, r: rate(o, about) })).sort((x, y) => y.r.raw - x.r.raw), who = await ask("ai").catch(() => ({})); let ai = null, why = who.use ? "" : "off";
      if (c.signal.aborted) return;
      if (who.use) {
        setStep(2);
        const text = [facts, "", "Готовые варианты сделок:", ...plain.map(({ o, r }) => `${o.id}: ${SIDE[o.dir]}, ${KIND[o.kind].toLowerCase()}, вход ${money(o.entry)}, стоп ${money(o.stop)}, цель ${money(o.target)}, прибыль к риску ${o.ratio.toFixed(1)}, оценка без новостей ${r.score} из 10 (${r.factors.map((f) => `${f.name.toLowerCase()} ${num(f.value)}`).join(", ")})`), "", `Индекс страха и жадности: ${got.mood ?? "нет данных"}${got.mood == null ? "" : ` (${MOOD(got.mood)})`}.`, "Заголовки новостей:", ...(got.items.length ? got.items.map((x, i) => `${i + 1}. [${x.own ? coin : "рынок"}, ${x.source}, ${when(x.at)}] ${x.title}`) : ["новостей нет, ставь news 0"])].join("\n");
        try { const r = await fetch("/api/ask", { method: "POST", signal: c.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "signal", messages: [{ role: "user", content: text }] }) }), t = await r.text(); if (!r.ok) throw new Error(JSON.parse(t).error); ai = read(t, list.map((o) => o.id), got.items.length); if (!ai) why = "ИИ ответил не по форме, поэтому оценка без него."; } catch (e) { if (c.signal.aborted) return; why = `${e.message} Оценка без ИИ.`; }
      }
      const rated = list.map((o) => ({ o, r: rate(o, { ...about, news: ai && got.items.length ? ai.news : null }) })).sort((x, y) => y.r.raw - x.r.raw), best = (ai && rated.find((x) => x.o.id === ai.choice)) || rated[0], wait = ai ? ai.choice === "wait" : best.r.score < 4;
      const res = { ...best.o, id: Date.now(), symbol, tf, bar, at: Date.now(), p0: price, h0: tick?.h ?? price, l0: tick?.l ?? price, wait, zone: undefined, touches: best.o.zone.touches.length, score: best.r.score, factors: best.r.factors, capped: best.r.capped, danger: danger(best.o, { trend: a.trend, history: h, mood: got.mood }), share: share(best.o), ai: ai && { ...ai, name: NAME[who.use] }, why, news: got.items, mood: got.mood, dry: got.failed };
      setS(res); setStep(3); done(res);
    })().catch((e) => { if (!c.signal.aborted) setError(e.message); });
    return () => c.abort();
  }, [turn]);
  const steps = ["Собираю новости", "Считаю варианты от уровней", "ИИ взвешивает новости"], marks = Object.fromEntries((s?.ai?.headlines || []).map((x) => [x.n - 1, x])), order = s ? s.news.map((x, i) => ({ ...x, i })).sort((x, y) => !!marks[y.i] - !!marks[x.i]).slice(0, 3) : [];
  return (
    <dialog ref={box} className="hud" aria-label="Сигнал" onClose={close} onClick={(e) => e.target === box.current && box.current.close()}>
      <div className="deck">
        <div className="deck-top"><h1>{base(env.symbol)} <small>{s ? "сигнал" : "анализ"}</small></h1><button type="button" className="link" onClick={() => box.current.close()}>Закрыть</button></div>
        {error ? <div className="scan"><p className="error" role="alert">{error}</p></div> : !s ? (
          <div className="scan" role="status"><Gauge live /><ol>{steps.map((t, i) => <li key={t} data-now={i === step || undefined} data-past={i < step || undefined}>{t}</li>)}</ol></div>
        ) : (
          <div className="cols">
            <section className="deal" data-dir={s.wait ? 0 : s.dir}>
              <h2>{s.wait ? "Лучше подождать" : SIDE[s.dir]}</h2><p>{s.wait ? `Уверенной сделки сейчас нет. Ближайшая идея: ${SIDE[s.dir].toLowerCase()}, вход${ENTRY[s.kind]}.` : `Вход${ENTRY[s.kind]}.`}</p>
              <dl><div><dt>Открыть</dt><dd>{money(s.entry)}</dd></div><div data-dir="1"><dt>Закрыть в плюс</dt><dd>{money(s.target)}<small>{percent(s.risk * s.ratio * 100)}</small></dd></div>{s.target2 && <div data-dir="1"><dt>Вторая цель</dt><dd>{money(s.target2)}<small>{percent((Math.abs(s.target2 - s.entry) / s.entry) * 100)}</small></dd></div>}<div data-dir="-1"><dt>Закрыть в минус</dt><dd>{money(s.stop)}<small>{percent(-s.risk * 100)}</small></dd></div><div><dt>Уровень риска</dt><dd data-risk={s.danger}>{s.danger}</dd></div><div><dt>Сколько взять</dt><dd>{Math.max(1, Math.round(s.share * 100))}%<small>депозита</small></dd></div></dl>
              <p className="dim">Тогда стоп заберёт 1% депозита, без плеча.</p>
            </section>
            {calc ? <section className="money"><h3>Мой профит</h3><Profit s={s} bet={bet} setBet={setBet} /></section> : <><section className="trust"><h3>Надёжность</h3><Gauge value={s.score} /><p>Сигнал {strength(s.score)}{s.capped ? ": выше 5 нельзя, такие сигналы здесь были в минус" : ""}</p><details><summary>Почему {s.score}</summary><ul>{s.factors.map((f) => <li key={f.name} data-dir={Math.sign(f.value)}><span>{f.name}</span><small>{f.note}</small><b>{f.value ? num(f.value) : "0"}</b></li>)}</ul></details></section>
            <section className="wire"><h3>Новости{s.mood != null && <small>страх и жадность: {s.mood}, {MOOD(s.mood)}</small>}</h3>
              {order.length ? <ul>{order.map((x) => { const m = marks[x.i]; return <li key={x.i} data-dir={m ? m.effect : 0}>{x.link ? <a href={x.link} target="_blank" rel="noopener noreferrer">{x.title}</a> : <span>{x.title}</span>}<small>{m?.why ? `${m.why}. ` : ""}{x.source}, {when(x.at)}</small></li>; })}</ul> : <p className="dim">{s.dry ? "Ленты новостей сейчас не отвечают." : "За последние дни новостей не нашлось."}</p>}
            </section>
            </>}
            <section className="voice">{s.ai ? <><p>{s.ai.text}</p>{s.ai.cancel && <p className="dim">{s.ai.cancel}</p>}</> : s.why === "off" ? <p>Новости показаны, но не оценены: ИИ не подключён. <button type="button" className="link" onClick={settings}>Подключить</button></p> : <p>{s.why}</p>}<p className="dim">Надёжность это число совпавших факторов, а не шанс на прибыль.</p></section>
          </div>
        )}
        {(s || error) && <div className="deck-end"><button type="button" disabled={!env.a} onClick={() => setTurn(turn + 1)}>Обновить сигнал</button>{s && <><button type="button" onClick={() => setCalc(!calc)}>{calc ? "Вернуть разбор" : "Посчитать профит"}</button><button type="button" className="main" onClick={() => { setPin(pin === s.id ? null : s.id); box.current.close(); }}>{pin === s.id ? "Снять с графика" : "Нанести на график"}</button></>}</div>}
      </div>
    </dialog>
  );
}
