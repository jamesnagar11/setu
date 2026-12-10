"use client";

import type { FormEvent, RefObject } from "react";
import { isDemoMode } from "@/lib/auth/store";
import type { Turn } from "../use-conversation";
import type { Status } from "../transport";
import { MessageTranscript } from "./message-transcript";
import { MessageComposer } from "./message-composer";

type ChatPanelProps = {
  composerRef: RefObject<HTMLTextAreaElement | null>;
  followRef: RefObject<boolean>;
  turns: Turn[];
  draft: string;
  notices: string;
  partial: string;
  status: Status;
  handsFree: boolean;
  dictating: boolean;
  waiting: boolean;
  locked: boolean;
  pending: boolean;
  onDraftChange: (value: string) => void;
  onSubmit: (event?: FormEvent<HTMLFormElement>) => void;
  onDictateClick: () => void;
};

export function ChatPanel({
  composerRef,
  followRef,
  turns,
  draft,
  notices,
  partial,
  status,
  handsFree,
  dictating,
  waiting,
  locked,
  pending,
  onDraftChange,
  onSubmit,
  onDictateClick,
}: ChatPanelProps) {
  return (
    <section className={"chat-panel state-" + status} aria-labelledby="conversation-heading">
      <div className="chat-heading">
        <h2 id="conversation-heading">Conversation</h2>
        <span>{isDemoMode ? "Sample answers" : "Campus sources"}</span>
      </div>

      <MessageTranscript
        turns={turns}
        composerRef={composerRef}
        followRef={followRef}
        onSelectDraft={onDraftChange}
      />

      <MessageComposer
        composerRef={composerRef}
        draft={draft}
        notices={notices}
        partial={partial}
        status={status}
        handsFree={handsFree}
        dictating={dictating}
        waiting={waiting}
        locked={locked}
        pending={pending}
        onDraftChange={onDraftChange}
        onSubmit={onSubmit}
        onDictateClick={onDictateClick}
      />
    </section>
  );
}
