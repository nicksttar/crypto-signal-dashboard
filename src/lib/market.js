// Открытые данные Binance, ключ не нужен. Если первый адрес не отвечает, пробуем второй
const REST = ["https://data-api.binance.vision", "https://api.binance.com"], LIVE = ["wss://data-stream.binance.vision/ws/", "wss://stream.binance.com:9443/ws/"];
async function get(path, signal) {
  let last;
  for (const host of REST) {
    try {
      const r = await fetch(host + path, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
      if (r.ok) return await r.json();
      last = new Error(r.status === 400 ? "Такой пары на Binance нет." : r.status === 429 || r.status === 418 ? "Binance просит подождать минуту: слишком много запросов." : `Binance ответил ошибкой ${r.status}.`); if (r.status === 400 || r.status === 429 || r.status === 418) break;
    } catch (e) { if (signal?.aborted) throw e; last = new Error("Binance не отвечает. Проверь интернет, иногда мешает VPN."); }
  }
  throw last;
}
export const candle = (k) => ({ t: k[0] / 1000, o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] });
export const candles = async (symbol, tf, limit = 1000, signal) => (await get(`/api/v3/klines?symbol=${symbol}&interval=${tf}&limit=${limit}`, signal)).map(candle);
const STABLE = /^(USDC|FDUSD|TUSD|USDP|DAI|BUSD|EUR|EURI|AEUR|USD1|XUSD|USDE|BFUSD|USDS|PAXG|RLUSD|U)USDT$/;
/** Пары к USDT, сначала те, которыми больше всего торгуют */
export async function pairs() {
  const all = await get("/api/v3/ticker/24hr?type=MINI&symbolStatus=TRADING").catch(() => get("/api/v3/ticker/24hr"));
  return all.filter((x) => x.symbol.endsWith("USDT") && !STABLE.test(x.symbol) && +x.quoteVolume > 0).sort((a, b) => b.quoteVolume - a.quoteVolume).map((x) => ({ symbol: x.symbol, price: +x.lastPrice, change: +x.openPrice ? (x.lastPrice / x.openPrice - 1) * 100 : 0 }));
}
/** Живая свеча. onCandle(свеча, закрылась ли). Сам переподключается */
export function live(symbol, tf, onCandle, onState) {
  let ws, dead = false, tries = 0, timer;
  const open = () => {
    if (dead) return; ws = new WebSocket(`${LIVE[tries % LIVE.length]}${symbol.toLowerCase()}@kline_${tf}`);
    ws.onopen = () => onState(true);
    ws.onmessage = (e) => { const k = JSON.parse(e.data).k; if (k && !dead) { tries = 0; onCandle({ t: k.t / 1000, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v }, k.x); } };
    ws.onclose = () => { if (dead) return; onState(false); tries++; timer = setTimeout(open, Math.min(30000, 1000 * 2 ** Math.min(tries, 5))); };
  };
  open(); return () => { dead = true; clearTimeout(timer); ws.onclose = null; ws.close(); };
}
export const TFS = [["15m", "15м", "15 минут"], ["1h", "1ч", "час"], ["4h", "4ч", "4 часа"], ["1d", "1д", "день"], ["1w", "1н", "неделя"]];
export const base = (symbol) => symbol.replace(/USDT$/, "");
export const digits = (x) => { const p = Math.abs(x) || 1; return (p >= 1000 ? 1 : p >= 100 ? 2 : p >= 1 ? 3 : Math.min(12, 3 - Math.floor(Math.log10(p)))); };
export const money = (p) => !Number.isFinite(p) ? "–" : (p || 0).toLocaleString("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: digits(p) });
export const percent = (x, sign = true) => `${sign && x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(Math.abs(x) < 10 ? 2 : 1).replace(".", ",")}%`;
