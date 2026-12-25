import { money, percent } from "../lib/market.js";
import { dollars, MAX, parse, profit } from "../lib/profit.js";

/** Своя сумма и своё плечо: что получишь на целях и что потеряешь на стопе. now: цена, если сделка уже открыта */
export default function Profit({ s, bet, setBet, now }) {
  const sum = parse(bet.sum), lev = Math.min(MAX, Math.max(1, Math.floor(parse(bet.lev) || 1))), r = sum && profit(s, sum, lev), Row = ([name, x]) => <div key={name} data-dir={Math.sign(x.money)}><dt>{name}</dt><dd>{dollars(x.money)}<small>{percent(x.part)}</small></dd></div>;
  return (
    <div className="profit">
      <div className="bet"><label>Моя сумма, $<input inputMode="decimal" value={bet.sum} onChange={(e) => setBet({ ...bet, sum: e.target.value.slice(0, 12) })} /></label><label>Плечо<input inputMode="numeric" value={bet.lev} onChange={(e) => setBet({ ...bet, lev: e.target.value.replace(/\D/g, "").slice(0, 3) })} onBlur={() => setBet({ ...bet, lev: String(lev) })} /></label></div>
      <input type="range" min="1" max={MAX} value={lev} aria-label="Плечо" style={{ "--p": `${((lev - 1) / (MAX - 1)) * 100}%` }} onChange={(e) => setBet({ ...bet, lev: e.target.value })} />
      {!r ? <p className="dim">Впиши сумму больше нуля.</p> : <>
        <dl>{[now != null && ["Сейчас", r.at(now)], [s.target2 ? "Первая цель" : "Цель", r.target], r.target2 && ["Вторая цель", r.target2], ["Стоп", r.stop]].filter(Boolean).map(Row)}
          <div><dt>Размер сделки</dt><dd>{dollars(r.size, false)}</dd></div>{r.liq > 0 && <div><dt>Ликвидация</dt><dd>≈ {money(r.liq)}</dd></div>}</dl>
        {r.dead ? <p className="error">С плечом {lev} биржа закроет сделку раньше стопа, и ты потеряешь всю сумму.</p> : <p className="dim">Комиссия {String(r.fee * 100).replace(".", ",")}% за вход и за выход уже вычтена.{lev > 1 || s.dir < 0 ? " Плата за удержание не учтена." : ""}</p>}
      </>}
    </div>
  );
}
