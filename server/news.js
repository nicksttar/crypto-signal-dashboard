// Новости из открытых лент самих изданий и индекс страха и жадности. Ключи не нужны
const NAMES = { BTC: "Bitcoin", ETH: "Ethereum", SOL: "Solana", BNB: "BNB", XRP: "XRP,Ripple", ADA: "Cardano", DOGE: "Dogecoin", AVAX: "Avalanche", DOT: "Polkadot", SHIB: "Shiba Inu", LTC: "Litecoin", TRX: "Tron", LINK: "Chainlink", BCH: "Bitcoin Cash", ATOM: "Cosmos", ETC: "Ethereum Classic", XLM: "Stellar", ALGO: "Algorand", TON: "Toncoin,TON", PEPE: "Pepe", SUI: "Sui", APT: "Aptos", ARB: "Arbitrum", OP: "Optimism", NEAR: "NEAR Protocol", UNI: "Uniswap", AAVE: "Aave", FIL: "Filecoin", ICP: "Internet Computer", HBAR: "Hedera", ZEC: "Zcash", XMR: "Monero", HYPE: "Hyperliquid", POL: "Polygon", TAO: "Bittensor", RENDER: "Render", INJ: "Injective", SEI: "Sei Network", WLD: "Worldcoin", ENA: "Ethena", ONDO: "Ondo", FET: "Artificial Superintelligence Alliance", TIA: "Celestia", KAS: "Kaspa", TRUMP: "Trump memecoin", BONK: "Bonk", WIF: "dogwifhat", FLOKI: "Floki", LDO: "Lido", CRV: "Curve", MKR: "MakerDAO", SKY: "Sky Protocol", JUP: "Jupiter" };
const TAGS = { BTC: "bitcoin", ETH: "ethereum", SOL: "solana", XRP: "xrp", BNB: "bnb", ADA: "cardano", DOGE: "dogecoin" };
const FEEDS = [["Cointelegraph", "https://cointelegraph.com/rss"], ["Decrypt", "https://decrypt.co/feed"], ["CryptoSlate", "https://cryptoslate.com/feed/"]], cache = new Map();
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const plain = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, k) => ENT[k] ?? m).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
export function parse(xml, source) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([x]) => { const tag = (t) => plain(x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`))?.[1] || ""), link = tag("link"); return { title: tag("title").slice(0, 220), link: /^https:\/\//.test(link) ? link : null, at: Date.parse(tag("pubDate")) || 0, source, extra: tag("description").slice(0, 300) }; }).filter((x) => x.title && x.at);
}
async function load(source, url) {
  const old = cache.get(url); if (old && Date.now() - old.at < 300000) return old.list;
  const r = await fetch(url, { headers: { "User-Agent": "CryptoSignal/2.0 (personal dashboard)", Accept: "application/rss+xml, application/xml" }, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(String(r.status));
  const list = parse(await r.text(), source); cache.set(url, { at: Date.now(), list }); return list;
}
/** Слова, по которым узнаём монету. Короткий тикер ищем только заглавными, чтобы не путать с обычным словом */
export function about(coin, item) {
  const names = (NAMES[coin] || "").split(",").filter(Boolean), text = `${item.title} ${item.extra}`, esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (names.some((n) => new RegExp(`(^|[^\\p{L}\\d])${esc(n)}($|[^\\p{L}\\d])`, "iu").test(text))) return true;
  return new RegExp(`(^|[^\\p{L}\\d])\\$?${esc(coin)}($|[^\\p{L}\\d])`, "u").test(text) && (coin.length > 3 || !NAMES[coin] || ["BTC", "ETH", "SOL", "XRP", "BNB", "ADA"].includes(coin));
}
export async function news(coin) {
  const feeds = [...FEEDS, ...(TAGS[coin] ? [["Cointelegraph", `https://cointelegraph.com/rss/tag/${TAGS[coin]}`]] : [["Cointelegraph", "https://cointelegraph.com/rss/tag/altcoins"]])];
  const [mood, ...parts] = await Promise.allSettled([fetch("https://api.alternative.me/fng/?limit=1", { signal: AbortSignal.timeout(10000) }).then((r) => r.json()), ...feeds.map(([s, u]) => load(s, u))]);
  const seen = new Set(), fresh = parts.flatMap((p) => (p.status === "fulfilled" ? p.value : [])).filter((x) => Date.now() - x.at < 4 * 86400000 && !seen.has(x.title) && seen.add(x.title)).sort((a, b) => b.at - a.at), own = fresh.filter((x) => about(coin, x)).slice(0, 8), rest = fresh.filter((x) => !own.includes(x)).slice(0, own.length >= 5 ? 2 : 4), value = Number(mood.value?.data?.[0]?.value);
  return { items: [...own.map((x) => ({ ...x, own: true })), ...rest].map(({ extra, ...x }) => x), mood: Number.isFinite(value) ? value : null, failed: parts.every((p) => p.status === "rejected") };
}
