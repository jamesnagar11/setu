"use client";

import { useEffect, useRef, type RefObject } from "react";
import { questions, sources } from "../../campus";
import { isDemoMode } from "@/lib/auth/store";
import type { Turn } from "../use-conversation";

type MessageTranscriptProps = {
  turns: Turn[];
  composerRef: RefObject<HTMLTextAreaElement | null>;
  followRef: RefObject<boolean>;
  onSelectDraft: (text: string) => void;
};

export function MessageTranscript({
  turns,
  composerRef,
  followRef,
  onSelectDraft,
}: MessageTranscriptProps) {
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (followRef.current && transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [turns, followRef]);

  function fillComposer(text: string) {
    onSelectDraft(text);
    composerRef.current?.focus();
  }

  return (
    <div
      className="transcript"
      ref={transcriptRef}
      onScroll={(event) => {
        const el = event.currentTarget;
        followRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
      }}
    >
      {turns.length === 0 ? (
        <div className="empty-chat">
          <p>What would you like to ask?</p>
          <div className="prompt-list">
            {questions.map((question) => (
              <button
                type="button"
                key={question.label}
                onClick={() => fillComposer(question.prompt)}
              >
                {question.prompt}
                <span aria-hidden>↗</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        turns.map((turn) => (
          <article className="turn" key={turn.id}>
            {turn.question && <p className="user-message">{turn.question}</p>}
            <div className="answer">
              <strong>Setu</strong>
              <p>{turn.answer || (turn.interrupted ? "This reply was interrupted." : "Working on your question…")}</p>
              {!!turn.answer && turn.interrupted && <small>Reply interrupted</small>}
              {turn.interrupted && turn.question && (
                <button
                  type="button"
                  className="text-link retry"
                  onClick={() => fillComposer(turn.question)}
                >
                  Edit and resend ↗
                </button>
              )}
              {turn.verified === false && !isDemoMode && (
                <p className="weaker">
                  Setu couldn’t verify this answer. <a href={sources.news.url}>Check institute notices ↗</a>
                </p>
              )}
              {turn.sources?.map((source, i) => (
                <a
                  className="source-card"
                  key={source.url + i}
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span aria-hidden>▤</span>
                  <div>
                    <strong>{source.title}</strong>
                    <small>
                      {[source.section, source.office, source.date].filter(Boolean).join(" · ") || "Open source"}
                    </small>
                  </div>
                  <span aria-hidden>↗</span>
                </a>
              ))}
            </div>
          </article>
        ))
      )}
    </div>
  );
}
