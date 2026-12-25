import { useEffect, useRef, useState } from "react";
import { ask } from "../lib/store.js";

const TOOLS = { claudecode: ["npm install -g @anthropic-ai/claude-code", "claude auth login"], codex: ["npm install -g @openai/codex", "codex login"] };
const AI = [
  ["claudecode", "Claude Code", "По твоей подписке Claude, ключ не нужен."],
  ["codex", "Codex", "По твоей подписке ChatGPT, ключ не нужен."],
  ["claude", "Claude по ключу", "Платишь за ответы с баланса API.", "https://platform.claude.com/settings/keys", "sk-ant-…"],
  ["gemini", "Gemini по ключу", "Ключ из Google AI Studio.", "https://aistudio.google.com/apikey", "Вставь ключ"],
];
export const NAME = { claudecode: "Claude", claude: "Claude", codex: "Codex", gemini: "Gemini" };

export default function Settings({ close }) {
  const box = useRef(null), [ai, setAi] = useState(null), [open, setOpen] = useState(null), [key, setKey] = useState(""), [busy, setBusy] = useState(""), [error, setError] = useState(""), [test, setTest] = useState("");
  const look = (fresh) => { setBusy("look"); setError(""); return ask("ai" + (fresh ? "?fresh=1" : "")).then((a) => { setAi(a); setOpen((o) => o || a.use || "claudecode"); }, (e) => setError(e.message)).finally(() => setBusy("")); };
  useEffect(() => { box.current.showModal(); look(true); }, []);
  const change = async (body) => { setError(""); setTest(""); setBusy("save"); try { setAi(await ask("ai", body)); setKey(""); } catch (e) { setError(e.message); } setBusy(""); };
  const pick = (id) => { setOpen(id); setKey(""); setError(""); setTest(""); if (ai?.states[id] === "ready" && ai.use !== id) change({ use: id }); };
  const check = async () => {
    setBusy("test"); setTest(""); setError("");
    try { const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "Проверка связи. Ответь одной короткой фразой, что ты на месте." }] }) }); const t = await r.text(); if (!r.ok) throw new Error(JSON.parse(t).error); setTest(t.trim()); } catch (e) { setError(e.message); }
    setBusy("");
  };
  const copy = (t) => navigator.clipboard?.writeText(t).then(() => setTest("Команда скопирована, вставь её в cmd."), () => {});
  return (
    <dialog ref={box} className="settings" aria-label="Настройки" onClose={close} onClick={(e) => e.target === box.current && box.current.close()}>
      <div className="sheet">
        <div className="top"><h1>Подключить ИИ</h1></div>
        {!ai ? <p className="dim" role="status">{error || "Смотрю, что установлено на компьютере."}</p> : AI.map(([id, name, about, url, hint]) => {
          const st = ai.states[id], on = ai.use === id, tool = TOOLS[id];
          return (
            <section key={id} className="ai" data-open={open === id || undefined}>
              <button type="button" className="opt" aria-pressed={on} aria-expanded={open === id} onClick={() => pick(id)}><i data-o={on ? "win" : "none"} /><span><b>{name}</b><small>{about}</small></span><em>{on ? "выбран" : st === "ready" ? "готов" : st === "login" ? "нужен вход" : tool ? "не установлен" : "нет ключа"}</em></button>
              {open === id && (tool ? st !== "ready" && (
                <div className="more"><p>{st === "login" ? "Программа есть, осталось войти. Выполни в cmd:" : "Выполни в cmd по очереди:"}</p><div className="cmds">{(st === "login" ? tool.slice(1) : tool).map((c) => <button key={c} type="button" className="code" title="Скопировать" onClick={() => copy(c)}>{c}</button>)}<button type="button" disabled={!!busy} onClick={() => look(true)}>{busy === "look" ? "Проверяю" : "Проверить снова"}</button></div></div>
              ) : st === "ready" ? <div className="more"><button type="button" className="link" onClick={() => change({ [id]: "" })}>Удалить ключ</button></div> : (
                <form className="more" onSubmit={(e) => { e.preventDefault(); if (key.trim()) change({ [id]: key, use: id }); }}><a href={url} target="_blank" rel="noopener">Где взять ключ</a><div className="row"><input type="password" autoComplete="off" aria-label={`Ключ, ${name}`} placeholder={hint} value={key} onChange={(e) => setKey(e.target.value)} /><button className="main" disabled={!key.trim() || !!busy}>Сохранить</button></div></form>
              ))}
            </section>);
        })}
        {error && ai && <p className="error" role="alert">{error}</p>}{test && <p role="status">{test}</p>}
        <p className="dim">Ключи лежат в файле на этом компьютере и на GitHub не попадают. Без ИИ работает всё, кроме чата и оценки новостей.</p>
        <div className="row"><button type="button" className="main" onClick={() => box.current.close()}>Готово</button>{ai?.use && <button type="button" disabled={!!busy} onClick={check}>{busy === "test" ? "Жду ответ" : "Проверить связь"}</button>}</div>
      </div>
    </dialog>
  );
}
