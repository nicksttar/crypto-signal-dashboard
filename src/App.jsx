import { useEffect, useMemo, useState } from "react";
import Ask from "./components/Ask.jsx";
import Chart from "./components/Chart.jsx";
import Journal, { STATE } from "./components/Journal.jsx";
import Pairs from "./components/Pairs.jsx";
import Profit from "./components/Profit.jsx";
import Settings from "./components/Settings.jsx";
import Signal from "./components/Signal.jsx";
import { analyse, around, scenarios, trend, measure, pivots } from "./lib/analysis.js";
import { settle } from "./lib/deal.js";
import { base, candles, live, money, percent, TFS } from "./lib/market.js";
import { history, RULES, TYPES } from "./lib/signals.js";
import { dollars, MAX, parse, profit } from "./lib/profit.js";
import { useSaved } from "./lib/store.js";
import { ago, DIR, drawing, facts, force, headline, plural, reasons, score, touches } from "./lib/words.js";

const LAYERS = [["levels", "Уровни"], ["lines", "Линии тренда"], ["averages", "Средние"], ["signals", "Сигналы"], ["rsi", "RSI"]], FRAMES = TFS.slice(0, 4);
const Arrow = ({ dir }) => <svg className="arrow" data-dir={dir} viewBox="0 0 20 20" aria-hidden="true"><path d={dir > 0 ? "M4 15L15 5M7 5h8v8" : dir < 0 ? "M4 5l11 10M15 7v8H7" : "M3 10h14M12 5l5 5-5 5"} /></svg>;

export default function App() {
  const [symbol, setSymbol] = useSaved("symbol", "BTCUSDT"), [tf, setTf] = useSaved("tf", "4h"), [show, setShow] = useSaved("view", { levels: true, lines: true, averages: false, signals: false, rsi: false }), [tab, setTab] = useState("view");
  const [data, setData] = useState(null), [tick, setTick] = useState(null), [online, setOnline] = useState(true), [error, setError] = useState(""), [frames, setFrames] = useState(null), [focus, setFocus] = useState(null), [open, setOpen] = useState(""), [again, setAgain] = useState(0), [log, setLog] = useSaved("log", []), [seen, setSeen] = useState(null), [pin, setPin] = useSaved("pin", null), [bet, setBet] = useSaved("bet", { sum: "100", lev: "1" }), id = symbol + tf;
  useEffect(() => { const f = () => setOpen("settings"); addEventListener("signal-settings", f); return () => removeEventListener("signal-settings", f); }, []);
  useEffect(() => { document.title = `${base(symbol)} ${tick && data?.id === id ? money(tick.c) : ""} Crypto Signal`; }, [tick, symbol, data, id]);
  useEffect(() => {
    const stop = new AbortController(); let off, timer; setError(""); setTick(null);
    const load = () => candles(symbol, tf, 1000, stop.signal).then((all) => {
      if (stop.signal.aborted) return; const now = all.at(-1), step = all.length > 1 ? all[1].t - all[0].t : 60, over = now.t + step <= Date.now() / 1000; if (all.length < 60) throw new Error("У этой монеты слишком короткая история. Возьми период поменьше."); setData({ id, bars: over ? all : all.slice(0, -1) }); if (!over) setTick(now);
    });
    load().then(() => {
      if (stop.signal.aborted) return; let first = true;
      off = live(symbol, tf, (x, closed) => { setTick(x); if (closed) setData((d) => (d?.id !== id ? d : { id, bars: d.bars.at(-1).t >= x.t ? d.bars : [...d.bars.slice(-999), x] })); }, (up) => { setOnline(up); if (up && !first) load().catch(() => {}); first = false; });
    }).catch((e) => { if (!stop.signal.aborted) setError(e.message); });
    return () => { stop.abort(); off?.(); clearTimeout(timer); };
  }, [symbol, tf, again]);
  useEffect(() => {
    let dead = false; setFrames(null); const load = () => Promise.all(FRAMES.map(([k, name]) => candles(symbol, k, 400).then((c) => { const b = c.slice(0, -1); return { k, name, dir: b.length < 60 ? null : trend(b, pivots(b), measure(b)).dir }; }, () => ({ k, name, dir: null })))).then((f) => !dead && setFrames(f));
    load(); const t = setInterval(load, 300000); return () => { dead = true; clearInterval(t); };
  }, [symbol]);

  const ready = data?.id === id, calm = useMemo(() => (ready ? analyse(data.bars) : null), [data, ready]), h = useMemo(() => (ready ? history(data.bars) : null), [data, ready]);
  // Живая цена перешла уровень: он сразу меняет роль, остальное ждёт закрытия свечи
  const price = tick?.c ?? (ready ? data.bars.at(-1).c : null), day = useMemo(() => { if (!ready || price == null) return null; const from = (tick?.t ?? data.bars.at(-1).t) - 86400, b = data.bars.findLast((x) => x.t <= from); return b && data.bars[1].t - data.bars[0].t <= 86400 ? (price / b.c - 1) * 100 : null; }, [data, ready, price]);
  const sides = calm && around(calm.all, price, calm.size), key = sides && [...sides.above, 0, ...sides.below].map((l) => l && l.price).join(), a = useMemo(() => calm && { ...calm, ...sides }, [calm, key]);
  const views = frames?.map((f) => (a && f.k === tf ? { ...f, dir: a.trend.dir } : f));
  const name = TFS.find(([k]) => k === tf)[2], last = ready ? data.bars.length - 1 : 0, fresh = h?.list.filter((s) => last - s.i <= 12).at(-1), sc = a && scenarios(a.below, a.above, a.size, price), choose = (s) => { setSymbol(s); setFocus(null); if (tab === "ask") setTab("view"); };
  const text = () => facts({ symbol: `${base(symbol)}/USDT`, tfName: name, a: { ...a, scenarios: sc }, h, price, frames: views || [], c: data.bars });
  // Сигнал, который нанесён на график: подписи с ценами и деньгами, и что с ним сейчас
  const deal = (ready && log.find((s) => s.id === pin && s.symbol === symbol)) || null, note = useMemo(() => {
    if (!deal) return null; const sum = parse(bet.sum), r = sum && profit(deal, sum, Math.min(MAX, Math.floor(parse(bet.lev) || 1))), row = (kind, name, p, x) => ({ kind, p, text: `${name} ${money(p)}`, more: x ? dollars(x.money) : percent((deal.dir * (p / deal.entry - 1)) * 100) });
    return { id: deal.id, dir: deal.dir, i: Math.max(0, data.bars.findLastIndex((x) => x.t <= deal.bar)), title: `${deal.wait ? "Идея: " : ""}${deal.dir > 0 ? (deal.wait ? "лонг" : "Лонг") : deal.wait ? "шорт" : "Шорт"}, ${deal.score} из 10`, rows: [{ kind: "entry", p: deal.entry, text: `Открыть ${money(deal.entry)}`, more: "" }, row("target", deal.target2 ? "Цель 1" : "Цель", deal.target, r && r.target), deal.target2 && row("target2", "Цель 2", deal.target2, r && r.target2), row("stop", "Стоп", deal.stop, r && r.stop)].filter(Boolean) };
  }, [deal, bet, data]);
  const state = deal && (tf === deal.tf && data.bars[0].t <= deal.bar ? settle(deal, tick && tick.t > data.bars.at(-1).t ? [...data.bars, tick] : data.bars).state : deal.result?.state || (deal.kind === "now" ? "open" : "waiting"));
  const recall = (s) => { setSeen(s); if (s.symbol !== symbol) setSymbol(s.symbol); if (s.tf !== tf) setTf(s.tf); setOpen("signal"); };
  const Level = ({ l }) => <button type="button" className="level" data-side={l.side} aria-pressed={focus === l.price} onClick={() => setFocus(focus === l.price ? null : l.price)}><i /><b>{money(l.price)}</b><span>{touches(l.touches.length)}</span><em>{percent((l.price / price - 1) * 100)}</em></button>;
  return (
    <>
      <header>
        <button type="button" className="symbol" onClick={() => setOpen("pairs")} aria-label={`Монета ${base(symbol)}, выбрать другую`}>{base(symbol)}<small>USDT</small><svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" /></svg></button>
        <div className="price"><b>{price == null ? "…" : money(price)}</b>{day != null && <em data-dir={Math.sign(day)}>{percent(day)} за сутки</em>}{!online && <span className="off">связь потеряна, переподключаюсь</span>}</div>
        <div className="tfs" role="group" aria-label="Одна свеча">{TFS.map(([k, t, full]) => <button key={k} type="button" aria-pressed={tf === k} aria-label={full} onClick={() => setTf(k)}>{t}</button>)}</div>
        <button type="button" className="gear" onClick={() => setOpen("settings")}>Настройки</button>
      </header>
      <main>
        <section className="board">
          <div className="layers" role="group" aria-label="Что показывать">{LAYERS.map(([k, t]) => <button key={k} type="button" data-k={k} aria-pressed={!!show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}>{t}</button>)}</div>
          {a ? <Chart id={id} bars={data.bars} a={a} history={h} tick={tick} show={show} focus={focus} deal={note} /> : <div className="chart wait" role="status">{error ? <><p>{error}</p><button type="button" className="main" onClick={() => setAgain(again + 1)}>Попробовать ещё</button></> : <p>Загружаю свечи</p>}</div>}
        </section>
        <aside>
          <div className="tabs" role="group" aria-label="Раздел">{[["view", "Картина"], ["test", "Проверка"], ["log", "Журнал"], ["ask", "Чат"]].map(([k, t]) => <button key={k} type="button" aria-pressed={tab === k} disabled={!a} onClick={() => setTab(k)}>{t}</button>)}</div>
          {a && tab === "view" && <div className="scroll view">
            <div className="verdict" data-dir={a.trend.dir}><h1>{headline(a.trend)}<Arrow dir={a.trend.dir} /></h1><p>{force(a.trend)}</p><details><summary>Почему</summary><p>{reasons(a.trend)} {drawing(a)}</p></details></div>
            {deal ? <><div className="pinned"><h2 data-dir={deal.dir}>{deal.wait ? "Идея: " : ""}{deal.dir > 0 ? "лонг" : "шорт"}</h2><span>{deal.wait ? "лучше подождать" : STATE[state]}</span></div><Profit s={deal} bet={bet} setBet={setBet} now={state === "open" && !deal.wait ? price : null} /><div className="row"><button type="button" onClick={() => recall(deal)}>Разбор</button><button type="button" onClick={() => setPin(null)}>Снять с графика</button></div></> : <><div className="frames">{FRAMES.map(([k, t], i) => <button key={k} type="button" aria-current={k === tf ? "true" : undefined} aria-label={`${t}: ${views ? (views[i].dir == null ? "нет данных" : `тренд ${DIR[views[i].dir]}`) : "считаю"}`} onClick={() => setTf(k)}>{t}{views && views[i].dir != null ? <Arrow dir={views[i].dir} /> : <span className="arrow">–</span>}</button>)}</div>
            <div className="levels">{a.above.slice(0, 2).reverse().map((l) => <Level key={l.price} l={l} />)}<div className="here"><b>{money(price)}</b><span>цена сейчас</span></div>{a.below.slice(0, 2).map((l) => <Level key={l.price} l={l} />)}{!a.above.length && !a.below.length && <p className="dim">Рядом нет цен, у которых график разворачивался хотя бы дважды.</p>}</div></>}
          </div>}
          {a && tab === "test" && <div className="scroll view">
            <div className="verdict"><h1>{h.total.n ? `${score(h.total.mean)} риска` : "Сделок не было"}</h1><p>{h.total.n ? `Столько в среднем принёс бы один сигнал на этом графике: ${plural(h.total.n, "сделка", "сделки", "сделок")}, в плюс ${h.total.wins}. ${h.total.mean > 0.05 && h.total.n >= 30 ? "Здесь сигналы работали, но прошлое ничего не обещает." : h.total.mean > 0 ? "Это слишком близко к нулю или сделок мало, верить рано." : "То есть торговать только по ним было бы в минус."}` : "Мало истории или рынок не дал ни одного сигнала."}</p></div>
            {Object.entries(TYPES).map(([k, [t]]) => { const s = h.types[k]; return <div key={k} className="kind"><h3>{t}<em data-dir={s.mean == null ? 0 : Math.sign(s.mean)}>{score(s.mean)}</em></h3>{s.n > 0 && <div className="share" role="img" aria-label={`В плюс ${s.wins} из ${s.n}`}><i style={{ width: `${(s.wins / s.n) * 100}%` }} /><span>в плюс {s.wins} из {s.n}</span></div>}</div>; })}
            <p>{fresh ? `Последний сигнал: ${TYPES[fresh.type][0][0].toLowerCase()}${TYPES[fresh.type][0].slice(1)}, ${fresh.dir > 0 ? "вверх" : "вниз"}, ${ago(last - fresh.i)}.` : "Свежих сигналов нет."}</p>
            <details><summary>Как считается</summary><p className="dim">{plural(data.bars.length, "свеча", "свечи", "свечей")}, вход по следующей свече, цель {RULES.reward} риска, комиссия 0,1% на вход и на выход. Риск это расстояние до отмены. Программа не видит будущего: на каждой свече берутся только данные до неё.</p>{Object.values(TYPES).map(([t, about]) => <p key={t} className="dim">{t}: {about[0].toLowerCase() + about.slice(1)}</p>)}</details>
            {!show.signals && <button type="button" onClick={() => setShow({ ...show, signals: true })}>Показать сигналы на графике</button>}
          </div>}
          {tab === "log" && <Journal list={log} save={setLog} open={recall} />}
          {a && tab === "ask" && <Ask key={id} facts={text()} question="Что происходит на графике и какие есть сценарии?" close={() => setTab("view")} />}
          <button type="button" className="fire" disabled={!a || !frames} onClick={() => { setSeen(null); setOpen("signal"); }}>Получить сигнал</button>
        </aside>
      </main>
      {open === "pairs" && <Pairs now={symbol} pick={choose} close={() => setOpen("")} />}
      {open === "signal" && (seen || a) && <Signal env={{ symbol: seen?.symbol || symbol, a, h, tf, frames: views, price, facts: a ? text() : "", bar: data?.bars.at(-1).t, tick }} pin={pin} setPin={(x) => { setPin(x); setTab("view"); }} bet={bet} setBet={setBet} ready={seen} done={(s) => setLog((l) => [s, ...l].slice(0, 100))} close={() => setOpen("")} settings={() => setOpen("settings")} />}
      {open === "settings" && <Settings close={() => { setOpen(""); dispatchEvent(new Event("signal-ai")); }} />}
    </>
  );
}
