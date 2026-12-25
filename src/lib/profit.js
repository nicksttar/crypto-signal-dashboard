// Сколько денег принесёт или заберёт сделка. Правила бессрочных фьючерсов Binance (USDⓈ-M), изолированная маржа
export const FEE = { spot: 0.001, futures: 0.0005 }, MAX = 125;
/** Доля, при которой биржа закрывает сделку сама. У BTC и ETH на малых позициях 0,4%, у остальных монет больше, берём 1% */
export const keep = (symbol) => (/^(BTC|ETH)USDT$/.test(symbol) ? 0.004 : 0.01);
/** sum: свои деньги, lev: плечо. Лонг без плеча это обычная покупка, ликвидации у неё нет */
export function profit(s, sum, lev) {
  const spot = lev === 1 && s.dir > 0, fee = spot ? FEE.spot : FEE.futures, size = sum * lev, q = size / s.entry, m = keep(s.symbol);
  const liq = spot ? null : (sum - s.dir * size) / (q * m - s.dir * q), dead = liq != null && s.dir * (liq - s.stop) >= 0;
  const at = (price) => { const money = s.dir * (price - s.entry) * q - fee * (size + q * price), out = liq != null && s.dir * (price - liq) <= 0 ? -sum : Math.max(-sum, money); return { money: out, part: (out / sum) * 100 }; };
  return { size, fee, liq, dead, at, target: at(s.target), target2: s.target2 ? at(s.target2) : null, stop: at(s.stop) };
}
export const parse = (x) => { const n = Number(String(x).replace(/\s/g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : null; };
export const dollars = (x, sign = true) => `${sign && x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toLocaleString("ru-RU", { minimumFractionDigits: sign && Math.abs(x) < 1000 ? 2 : 0, maximumFractionDigits: Math.abs(x) < 1000 ? 2 : 0 })} $`;
