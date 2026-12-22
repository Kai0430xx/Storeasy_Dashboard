import { useEffect, useRef, useState } from "react";
import { getFunctions, httpsCallable } from "firebase/functions";
import { operationHelp } from "./operation-help";
import "./operation-assistant.css";

type Message = { role: "user" | "assistant"; text: string; reference?: string };
const aiEnabled = import.meta.env.VITE_OPERATION_ASSISTANT_AI === "true";
const example = "我先做了新倉轉入，舊倉轉出找不到新倉，怎麼辦？";

export default function OperationAssistant() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const sending = useRef(false);

  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, messages, pending]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  async function send(question: string) {
    const text = question.trim();
    if (!text || sending.current) return;
    sending.current = true;
    const questionMessage: Message = { role: "user", text };
    const next = [...messages, questionMessage].slice(-12);
    const questions = next.filter(message => message.role === "user").map(message => message.text).slice(-3);
    const help = operationHelp(questions);
    setMessages(next);
    setDraft("");
    setPending(true);
    let reply = help.answer;

    try {
      if (aiEnabled && help.passages.length) {
        const ask = httpsCallable<{ questions: string[]; passages: string[] }, { answer: string }>(
          getFunctions(undefined, "asia-east1"), "operationAssistant", { timeout: 20000 },
        );
        const { data } = await ask({ questions, passages: help.passages.map(text => text.slice(0, 1800)) });
        if (typeof data.answer === "string" && data.answer.trim()) reply = data.answer.trim();
      }
    } catch {
      reply = "AI 暫時無法連線，這是相關的操作手冊內容。\n\n" + reply;
    } finally {
      setMessages([...next, { role: "assistant", text: reply, reference: help.reference }]);
      setPending(false);
      sending.current = false;
    }
  }

  return <div className="operation-assistant" onKeyDown={event => {
    if (open && event.key === "Escape") close();
  }}>
    {open && <section className="operation-assistant-panel" id="operation-assistant-panel"
      aria-labelledby="operation-assistant-title">
      <header>
        <h2 id="operation-assistant-title">操作助理</h2>
        <button type="button" aria-label="關閉操作助理" onClick={close}>×</button>
      </header>
      <div className="operation-assistant-log" ref={log} role="log" aria-label="對話紀錄">
        {!messages.length && <>
          <p>告訴我你剛做了什麼，或想查哪個操作。</p>
          <button type="button" className="secondary" onClick={() => void send(example)}>{example}</button>
        </>}
        {messages.map((message, index) =>
          <div className={`operation-assistant-message ${message.role}`} key={index}>
            <strong>{message.role === "user" ? "你" : "操作助理"}</strong>
            <p>{message.text}</p>
            {message.reference && <small>操作手冊 › {message.reference}</small>}
          </div>,
        )}
        {pending && <p role="status">正在查詢操作步驟…</p>}
      </div>
      <form onSubmit={event => { event.preventDefault(); void send(draft); }}>
        {aiEnabled && <small>請勿輸入客戶姓名、電話或其他個資。</small>}
        <textarea ref={input} aria-label="輸入操作問題" placeholder="輸入操作問題"
          value={draft} onChange={event => setDraft(event.target.value)} maxLength={500} rows={2} />
        <button type="submit" className="primary" disabled={pending || !draft.trim()}>送出</button>
      </form>
    </section>}
    <button ref={trigger} type="button" className="operation-assistant-trigger" aria-label="操作助理"
      aria-expanded={open} aria-controls={open ? "operation-assistant-panel" : undefined}
      onClick={() => open ? close() : setOpen(true)}>
      <span aria-hidden="true">💬</span>
    </button>
  </div>;
}
