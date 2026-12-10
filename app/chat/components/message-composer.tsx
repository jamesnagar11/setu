"use client";

import type { FormEvent, KeyboardEvent, RefObject } from "react";
import { MicIcon } from "../../ui";
import type { Status } from "../transport";

type MessageComposerProps = {
  composerRef: RefObject<HTMLTextAreaElement | null>;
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

export function MessageComposer({
  composerRef,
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
}: MessageComposerProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onSubmit();
    }
  }

  return (
    <div className="composer-area">
      {notices && (
        <p className="composer-notice" role="status">
          {notices}
        </p>
      )}
      {partial && <p className="composer-notice partial-live">{partial}</p>}
      <form className={"composer" + (dictating ? " is-dictating" : "")} onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="message">
          Ask a campus question
        </label>
        <textarea
          id="message"
          ref={composerRef}
          value={draft}
          onChange={(event) => {
            onDraftChange(event.target.value);
          }}
          onKeyDown={handleKeyDown}
          maxLength={4000}
          placeholder="Ask a campus question…"
          rows={2}
        />
        <div className="composer-actions">
          <button
            className="button secondary dictate"
            type="button"
            disabled={locked || handsFree || (waiting && !dictating) || (!dictating && pending)}
            onClick={onDictateClick}
          >
            <MicIcon size={17} />
            {dictating ? (status === "listening" ? "Stop recording" : "Cancel dictation") : "Dictate"}
          </button>
          <button
            className="button primary send"
            disabled={locked || !draft.trim() || dictating || waiting || pending}
          >
            Send <span aria-hidden>↑</span>
          </button>
        </div>
      </form>
    </div>
  );
}
