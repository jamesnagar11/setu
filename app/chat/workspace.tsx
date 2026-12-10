"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useAuthStore } from "@/lib/auth/store";
import { useConversation } from "./use-conversation";
import type { Status } from "./transport";
import { WorkspaceHeader } from "./components/workspace-header";
import { Horizon } from "./horizon";
import { AssistantStage } from "./components/assistant-stage";
import { ChatPanel } from "./components/chat-panel";
import { AuthGateDialog } from "./components/auth-gate-dialog";

const draftKey = "setu.pending-draft";
const labels: Record<Status, string> = {
  idle: "Ready to talk",
  connecting: "Connecting",
  listening: "Listening",
  thinking: "Preparing a reply",
  speaking: "Setu is speaking",
  muted: "Microphone muted",
  disconnected: "Disconnected",
};

export default function Workspace() {
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const user = useAuthStore((state) => state.user);
  const isCheckingSession = useAuthStore((state) => state.isCheckingSession);
  const storeError = useAuthStore((state) => state.error);
  const signOut = useAuthStore((state) => state.signOut);
  const clearSession = useAuthStore((state) => state.clearSession);
  const enterDemo = useAuthStore((state) => state.enterDemo);

  const [accountError, setAccountError] = useState("");
  const [draft, setDraft] = useState("");
  const [leaving, setLeaving] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const follow = useRef(true);
  const workspaceRef = useRef<HTMLDivElement>(null);


  const appendDictation = useCallback((text: string) => {
    setDraft((previous) => [previous.trimEnd(), text].filter(Boolean).join(" ").slice(0, 4000));
    composer.current?.focus();
  }, []);

  const expire = useCallback(() => {
    clearSession();
    dialog.current?.showModal();
  }, [clearSession]);

  const conversation = useConversation(appendDictation, expire);
  const checking = !hasHydrated || isCheckingSession;

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      const fromQuestion = new URLSearchParams(location.search).get("q");
      const fromAuth = sessionStorage.getItem(draftKey);
      sessionStorage.removeItem(draftKey);
      if (fromAuth || fromQuestion) {
        setDraft((fromAuth || fromQuestion || "").slice(0, 4000));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const lastTurn = conversation.turns.at(-1);
  const pending = !!lastTurn && !lastTurn.sources && !lastTurn.interrupted;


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
    if (await conversation.send(text)) {
      setDraft((previous) => (previous.trim() === text ? "" : previous));
    }
  }

  async function logout() {
    setLeaving(true);
    conversation.end();
    try {
      signOut();
      conversation.clear();
      setDraft("");
      setAccountError("");
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Sign-out failed. Try again.");
    } finally {
      setLeaving(false);
    }
  }


  const { mode, status } = conversation;
  const handsFree = mode === "hands-free";
  const dictating = mode === "dictation";
  const waiting = status === "connecting";
  const locked = checking || leaving;
  const statusText =
    waiting && mode
      ? "Opening microphone"
      : dictating && status === "thinking"
        ? "Transcribing"
        : dictating && status === "listening"
          ? "Recording dictation"
          : labels[status];
  const notices = conversation.notice || accountError || storeError || "";

  return (
    <>
      <WorkspaceHeader
        hasUser={!!user}
        leaving={leaving}
        onLogout={logout}
        onRememberDraft={rememberDraft}
      />

      <main id="main-content" className="wrap workspace" ref={workspaceRef}>
        <Horizon audio={conversation.audio} workspaceRef={workspaceRef} status={status}
          enabled={mode !== null && !waiting} sampleDemo={conversation.sampleDemo} />

        <div className="workspace-top">
          <div>
            <p className="eyebrow">
              <span /> IIIT BHAGALPUR
            </p>
            <h1>Campus assistant</h1>
          </div>
          {conversation.turns.length > 0 && (
            <button
              className="button secondary new-chat"
              onClick={() => {
                conversation.clear();
                setDraft("");
              }}
            >
              ＋ New conversation
            </button>
          )}
        </div>

        <div className="workspace-grid">
          <AssistantStage
            status={status}
            mode={mode}
            waiting={waiting}
            locked={locked}
            pending={pending}
            statusText={statusText}
            onMicCheck={() => void conversation.start("mic-check")}
            onStartHandsFree={() => {
              if (allowed()) {
                void conversation.start("hands-free");
              }
            }}
            onMute={conversation.mute}
            onEnd={() => {
              conversation.end();
            }}
          />

          <ChatPanel
            composerRef={composer}
            followRef={follow}
            turns={conversation.turns}
            draft={draft}
            notices={notices}
            partial={conversation.partial}
            status={status}
            handsFree={handsFree || mode === "mic-check"}
            dictating={dictating}
            waiting={waiting}
            locked={locked}
            pending={pending}
            onDraftChange={setDraft}
            onSubmit={submit}
            onDictateClick={() => {
              if (dictating) {
                if (status === "listening") conversation.finishDictation();
                else conversation.end();
              } else if (allowed()) {
                void conversation.start("dictation");
              }
            }}
          />
        </div>

        <p className="workspace-foot">
          Check the original institute source for deadlines and official instructions.
        </p>
      </main>

      <AuthGateDialog
        dialogRef={dialog}
        onRememberDraft={rememberDraft}
        onEnterDemo={enterDemo}
      />
    </>
  );
}
