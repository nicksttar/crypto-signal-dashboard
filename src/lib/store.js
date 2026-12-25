import { useState } from "react";
const load = (key, start) => { try { return JSON.parse(localStorage.getItem("signal-" + key)) ?? start; } catch { return start; } };
const save = (key, v) => { try { localStorage.setItem("signal-" + key, JSON.stringify(v)); } catch { /* память браузера закрыта или полна */ } };
export { load, save };
export function useSaved(key, start) {
  const [v, set] = useState(() => load(key, start));
  return [v, (x) => set((old) => { const n = typeof x === "function" ? x(old) : x; save(key, n); return n; })];
}
export async function ask(path, body) {
  let r; try { r = await fetch("/api/" + path, body && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); } catch { throw new Error("Нет связи с приложением. Окно с командой не закрыто?"); }
  const data = await r.json().catch(() => ({})); if (!r.ok) throw new Error(data.error || "Не получилось. Попробуй ещё раз."); return data;
}
