import { useEffect, useState } from "react";
import { settle } from "../lib/deal.js";
import { base, candles, money, TFS } from "../lib/market.js";
import { plural, score } from "../lib/words.js";
export const STATE = { target: "цель", stop: "стоп", open: "в сделке", waiting: "ждёт входа", missed: "не дошла до входа", expired: "вход не случился" }, SEC = { "15m": 900, "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800 }, OVER = ["target", "stop", "missed", "expired"];
/** Все выданные сигналы и чем они кончились на самом деле */
export default function Journal({ list, save, open }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let dead = false; const live = list.filter((s) => !s.wait && !OVER.includes(s.result?.state)); if (!live.length) return; setBusy(true);
    (async () => { const found = {}; for (const s of live) { try { const n = Math.min(1000, Math.ceil((Date.now() / 1000 - s.bar) / SEC[s.tf]) + 2); found[s.id] = settle(s, await candles(s.symbol, s.tf, n)); } catch { /* проверим в другой раз */ } if (dead) return; } save((all) => all.map((s) => (found[s.id] ? { ...s, result: found[s.id] } : s))); setBusy(false); })();
    return () => { dead = true; };
  }, []);
  const deals = list.filter((s) => !s.wait), over = deals.filter((s) => s.result?.r != null), wins = over.filter((s) => s.result.r > 0).length, mean = over.length ? over.reduce((n, s) => n + s.result.r, 0) / over.length : null, high = over.filter((s) => s.score >= 7);
  return (
    <div className="scroll view">
      <div className="verdict"><h1>{over.length ? `${wins} из ${over.length} в плюс` : deals.length ? "Ждём итогов" : "Пока пусто"}</h1><p>{over.length ? `В среднем ${score(mean)} риска на сделку, без комиссии. ${high.length ? `С надёжностью 7 и выше: ${high.filter((s) => s.result.r > 0).length} из ${high.length}.` : ""} ${over.length < 20 ? "Выводы можно делать хотя бы с двадцати сделок." : ""}` : deals.length ? `${plural(deals.length, "сигнал ещё не закрыт", "сигнала ещё не закрыты", "сигналов ещё не закрыты")}.` : "Здесь появятся все сигналы, и программа сама проверит, чем каждый закончился."}{busy ? " Проверяю." : ""}</p></div>
      <div className="log">{list.map((s) => <button key={s.id} type="button" data-dir={s.wait ? 0 : s.dir} onClick={() => open(s)}><b>{base(s.symbol)}</b><span>{s.wait ? "ждать" : s.dir > 0 ? "лонг" : "шорт"}, {TFS.find(([k]) => k === s.tf)[1]}<small>{s.wait ? new Date(s.at).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) : `вход ${money(s.entry)}`}</small></span><i>{s.score}</i><em data-dir={s.result?.r == null ? 0 : Math.sign(s.result.r)}>{s.wait ? "" : STATE[s.result?.state || "waiting"]}</em></button>)}</div>
    </div>
  );
}
