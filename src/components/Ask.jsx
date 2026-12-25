import { useEffect, useRef, useState } from "react";
import { ask } from "../lib/store.js";
import { NAME } from "./Settings.jsx";

/** Чат с ИИ о графике. facts: данные разбора, question: первый вопрос */
export default function Ask({ facts, question, close }) {
  const [ai, setAi] = useState(null), [chat, setChat] = useState([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [copied, setCopied] = useState("");
  const stop = useRef(null), end = useRef(null), ready = !!ai?.use, first = useRef(false);
  const send = async (q, before = chat) => {
    const list = [...before, { role: "user", content: q }]; setChat([...list, { role: "assistant", content: "" }]); setBusy(true); setError(""); setText("");
    const c = (stop.current = new AbortController());
    try {
      const r = await fetch("/api/ask", { method: "POST", signal: c.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: list.map((m, i) => (i ? m : { ...m, content: `${facts}\n\nВопрос: ${m.content}` })) }) });
      if (!r.ok) throw new Error((await r.json()).error);
      const reader = r.body.getReader(), dec = new TextDecoder(); let out = "";
      for (;;) { const { done, value } = await reader.read(); if (done) break; out += dec.decode(value, { stream: true }); setChat([...list, { role: "assistant", content: out }]); }
      if (!out.trim()) throw new Error("Ответ пришёл пустым. Попробуй ещё раз.");
    } catch (e) { if (c.signal.aborted) return; setChat(before); setText(q === question ? "" : q); setError(e.message || "Не получилось спросить."); }
    setBusy(false);
  };
  const check = () => ask("ai").then((a) => { setAi(a); if (a.use && !first.current) { first.current = true; send(question, []); } }, (e) => { setAi({}); setError(e.message); });
  const settings = () => dispatchEvent(new Event("signal-settings"));
  useEffect(() => { check(); addEventListener("signal-ai", check); return () => { removeEventListener("signal-ai", check); stop.current?.abort(); }; }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [chat]);
  const outside = async () => { const all = `${facts}\n\nОбъясни простыми словами, без обещаний: ${question}`; try { await navigator.clipboard.writeText(all); setCopied("Вопрос скопирован, вставь его в чат"); } catch { setCopied("Скопировать не вышло"); } open("https://claude.ai/new", "_blank", "noopener"); };
  return (
    <section className="ask" aria-label="Вопрос ИИ">
      <div className="ask-head"><b>{ready ? NAME[ai.use] : "ИИ"}</b>{ready && <button type="button" className="link" onClick={settings}>Сменить</button>}<button type="button" className="link end" onClick={close}>Закрыть</button></div>
      {!ai ? <p className="dim">Подключаюсь…</p> : !ready ? (
        <div className="scroll connect">
          <p>Подключи свой ИИ, и он объяснит график прямо здесь. Подойдёт Claude, Codex или Gemini.</p>
          <button type="button" className="main" onClick={settings}>Подключить ИИ</button>
          <button type="button" className="link" onClick={outside}>Скопировать вопрос и открыть обычный Claude</button>{copied && <p className="dim" role="status">{copied}</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      ) : (
        <>
          <div className="scroll chat" aria-live="polite">
            {chat.map((m, i) => <p key={i} data-who={m.role}>{m.content || <span className="think">думает</span>}</p>)}
            {error && <p className="error" role="alert">{error}</p>}{error && !chat.length && <div className="row"><button type="button" onClick={() => send(question, [])}>Спросить ещё раз</button><button type="button" onClick={settings}>Настройки</button></div>}<i ref={end} />
          </div>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !busy) send(text.trim()); }}><input aria-label="Твой вопрос" placeholder="Спроси ещё" value={text} onChange={(e) => setText(e.target.value)} /><button className="main" disabled={busy || !text.trim()}>Спросить</button></form>
        </>
      )}
    </section>
  );
}
