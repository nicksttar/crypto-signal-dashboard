import { useEffect, useRef, useState } from "react";
import { base, money, pairs, percent } from "../lib/market.js";
let cache = { at: 0, list: null };
export default function Pairs({ now, pick, close }) {
  const box = useRef(null), [list, setList] = useState(cache.list), [q, setQ] = useState(""), [error, setError] = useState("");
  useEffect(() => { box.current.showModal(); if (Date.now() - cache.at > 60000) pairs().then((l) => { cache = { at: Date.now(), list: l }; setList(l); }, (e) => setError(e.message)); }, []);
  const found = (list || []).filter((p) => base(p.symbol).includes(q.trim().toUpperCase().replace(/[/\s]?USDT$/, ""))).slice(0, 60), go = (s) => { pick(s); box.current.close(); };
  return (
    <dialog ref={box} className="pairs" aria-label="Выбор монеты" onClose={close} onClick={(e) => e.target === box.current && box.current.close()}>
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); if (found[0]) go(found[0].symbol); }}>
        <input autoFocus aria-label="Найти монету" placeholder="Найти монету, например SOL" autoCapitalize="characters" spellCheck="false" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="scroll">{!list ? <p className="dim" role="status">{error || "Загружаю список."}</p> : found.length ? found.map((p) => <button key={p.symbol} type="button" className="pair" aria-current={p.symbol === now ? "true" : undefined} onClick={() => go(p.symbol)}><b>{base(p.symbol)}</b><span>{money(p.price)}</span><em data-dir={Math.sign(p.change)}>{percent(p.change)}</em></button>) : <p className="dim">Такой монеты в паре с USDT нет.</p>}</div>
      </form>
    </dialog>
  );
}
