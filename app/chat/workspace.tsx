"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Brand, InstituteMark, MicIcon, Avatar } from "../ui";
import { questions, sources } from "../campus";
import { demo, enterDemo, session, signOut, type User } from "../(Auth)/session";
import { Horizon } from "./horizon";
import { useConversation } from "./use-conversation";
import type { Status } from "./transport";

const draftKey = "setu.pending-draft";
const labels: Record<Status, string> = {
  idle: "Ready to talk", connecting: "Connecting", listening: "Listening",
  thinking: "Preparing a reply", speaking: "Setu is speaking", muted: "Microphone muted",
  disconnected: "Disconnected",
};

export default function Workspace() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [accountError, setAccountError] = useState("");
  const [draft, setDraft] = useState("");
  const [leaving, setLeaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const appendDictation = useCallback((text: string) => {
    setDraft(previous => [previous.trimEnd(), text].filter(Boolean).join(" ").slice(0, 4000));
    composer.current?.focus();
  }, []);
  const expire = useCallback(() => { setUser(null); dialog.current?.showModal(); }, []);
  const conversation = useConversation(appendDictation, expire);

  useEffect(() => {
    const request = new AbortController();
    const fromQuestion = new URLSearchParams(location.search).get("q");
    Promise.resolve().then(() => {
      if (request.signal.aborted) return;
      const fromAuth = sessionStorage.getItem(draftKey);
      sessionStorage.removeItem(draftKey);
      if (fromAuth || fromQuestion) setDraft((fromAuth || fromQuestion || "").slice(0, 4000));
    });
    const timer = setTimeout(() => request.abort(), 10000);
    let mounted = true;
    session(request.signal).then(result => { if (mounted) setUser(result); })
      .catch(() => { if (mounted) setAccountError("The account service is unavailable. You can still explore the assistant."); })
      .finally(() => { if (mounted) setChecking(false); clearTimeout(timer); });
    return () => { mounted = false; request.abort(); clearTimeout(timer); };
  }, []);

  useEffect(() => {
    if (follow.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [conversation.turns]);

  function allowed() {
    if (checking || leaving) return false;
    if (user) return true;
    if (!dialog.current?.open) dialog.current?.showModal();
    return false;
  }

  function rememberDraft() {
    if (draft.trim()) sessionStorage.setItem(draftKey, draft);
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || !allowed()) return;
    follow.current = true;
    if (await conversation.send(text)) setDraft(previous => previous.trim() === text ? "" : previous);
  }

  function composerKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  async function logout() {
    setLeaving(true);
    conversation.end();
    try {
      await signOut();
      conversation.clear();
      setDraft("");
      setUser(null);
      setAccountError("");
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Sign-out failed. Try again.");
    } finally { setLeaving(false); }
  }

  const { mode, status } = conversation;
  const handsFree = mode === "hands-free";
  const dictating = mode === "dictation";
  const waiting = status === "connecting";
  const locked = checking || leaving;
  const statusText = waiting && mode ? "Opening microphone" : dictating && status === "thinking" ? "Transcribing" : dictating && status === "listening" ? "Recording dictation" : labels[status];
  const notices = conversation.notice || accountError;
  const lastTurn = conversation.turns.at(-1);
  const pending = !!lastTurn && !lastTurn.sources && !lastTurn.interrupted;

  return <>
    <header className="site-header"><div className="wrap header-inner"><Brand />
      <div className="header-actions">
        {demo && <span className="demo-tag">Local demo</span>}
        {user ? <button className="plain-link" onClick={logout} disabled={leaving}>{leaving ? "Signing out…" : "Sign out"}</button>
          : <Link className="plain-link" href="/signin" onClick={rememberDraft}>Sign in</Link>}
        <InstituteMark />
      </div>
    </div></header>

    <main id="main-content" className="wrap workspace">
      <div className="workspace-top"><div><p className="eyebrow"><span /> IIIT BHAGALPUR</p><h1>Campus assistant</h1></div>
        {conversation.turns.length > 0 && <button className="button secondary new-chat" onClick={() => { conversation.clear(); setDraft(""); }}>＋ New conversation</button>}
      </div>
      <div className="workspace-grid">
        <section className={"voice-stage state-" + status} aria-labelledby="voice-heading">
          <Horizon audio={conversation.audio} status={status} enabled={mode !== null && !waiting} sampleDemo={conversation.sampleDemo} />
          <div className="voice-meta"><span>SETU VOICE</span><span role="status" className="status-chip"><i />{statusText}</span></div>
          <div className="voice-center">
            <Avatar />
            <h2 id="voice-heading">{handsFree ? "Hands-free conversation" : "Talk to Setu"}</h2>
            <p>{handsFree ? "Speak when you’re ready. You can interrupt at any time." : "Ask a campus question out loud, or use the composer."}</p>
            {handsFree ? <div className="call-controls">
              <button className="button secondary" disabled={waiting} onClick={conversation.mute}>{status === "muted" ? "Unmute" : "Mute"}</button>
              <button className="button end-button" onClick={() => conversation.end()}>{waiting ? "Cancel" : "End conversation"}</button>
            </div> : <button className="button primary voice-cta" disabled={locked || dictating || waiting || pending} onClick={() => { if (allowed()) void conversation.start("hands-free"); }}><MicIcon /> Start hands-free</button>}
          </div>
          <div className="voice-bottom"><span aria-hidden>◉</span> {handsFree && !waiting && status !== "muted" ? "Microphone active" : status === "muted" ? "Microphone muted" : dictating && status === "listening" ? "Microphone active for dictation" : "Mic starts only when you choose"}</div>
        </section>

        <section className="chat-panel" aria-labelledby="conversation-heading">
          <div className="chat-heading"><h2 id="conversation-heading">Conversation</h2><span>{demo ? "Sample answers" : "Campus sources"}</span></div>
          <div className="transcript" ref={transcript} onScroll={event => {
            const el = event.currentTarget;
            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          }}>
            {conversation.turns.length === 0 ? <div className="empty-chat">
              <p>What would you like to ask?</p>
              <div className="prompt-list">{questions.map(question => <button type="button" key={question.label} onClick={() => { setDraft(question.prompt); composer.current?.focus(); }}>{question.prompt}<span aria-hidden>↗</span></button>)}</div>
            </div> : conversation.turns.map(turn => <article className="turn" key={turn.id}>
              {turn.question && <p className="user-message">{turn.question}</p>}
              <div className="answer"><strong>Setu</strong>
                <p>{turn.answer || (turn.interrupted ? "This reply was interrupted." : "Working on your question…")}</p>
                {!!turn.answer && turn.interrupted && <small>Reply interrupted</small>}
                {turn.interrupted && turn.question && <button type="button" className="text-link retry" onClick={() => {
                  setDraft(turn.question);
                  composer.current?.focus();
                }}>Edit and resend ↗</button>}
                {turn.verified === false && !demo && <p className="weaker">Setu couldn’t verify this answer. <a href={sources.news.url}>Check institute notices ↗</a></p>}
                {turn.sources?.map((source, i) => <a className="source-card" key={source.url + i} href={source.url} target="_blank" rel="noreferrer">
                  <span aria-hidden>▤</span><div><strong>{source.title}</strong><small>{[source.section, source.office, source.date].filter(Boolean).join(" · ") || "Open source"}</small></div><span aria-hidden>↗</span>
                </a>)}
              </div>
            </article>)}
          </div>
          <div className="composer-area">
            {notices && <p className="composer-notice" role="status">{notices}</p>}
            {conversation.partial && <p className="composer-notice">{conversation.partial}</p>}
            <form className="composer" onSubmit={submit}>
              <label className="sr-only" htmlFor="message">Ask a campus question</label>
              <textarea id="message" ref={composer} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={composerKey} maxLength={4000} placeholder="Ask a campus question…" rows={2} />
              <div className="composer-actions">
                <button className="button secondary dictate" type="button" disabled={locked || handsFree || (waiting && !dictating) || (!dictating && pending)} onClick={() => {
                  if (dictating) {
                    if (status === "listening") conversation.finishDictation();
                    else conversation.end();
                  } else if (allowed()) void conversation.start("dictation");
                }}><MicIcon size={17} />{dictating ? status === "listening" ? "Stop recording" : "Cancel dictation" : "Dictate"}</button>
                <button className="button primary send" disabled={locked || !draft.trim() || dictating || waiting || pending}>Send <span aria-hidden>↑</span></button>
              </div>
            </form>
          </div>
        </section>
      </div>
      <p className="workspace-foot">Check the original institute source for deadlines and official instructions.</p>
    </main>

    <dialog ref={dialog} className="gate-dialog" aria-labelledby="gate-heading">
      <form method="dialog"><button className="dialog-close" aria-label="Close signin prompt" autoFocus>×</button></form>
      <h2 id="gate-heading">Sign in to talk to Setu</h2>
      <p>Your question stays in the composer while you sign in.</p>
      <Link href="/signin" onClick={rememberDraft} className="button primary">Sign in <span aria-hidden>↗</span></Link>
      <Link href="/signup" onClick={rememberDraft} className="button secondary">Create an account</Link>
      {demo && <button type="button" className="text-link" onClick={() => { setUser(enterDemo()); dialog.current?.close(); }}>Use demo account ↗</button>}
    </dialog>
  </>;
}
