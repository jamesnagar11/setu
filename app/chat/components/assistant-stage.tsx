"use client";

import { Avatar, MicIcon } from "../../ui";
import type { Status } from "../transport";

type AssistantStageProps = {
  status: Status;
  mode: "mic-check" | "hands-free" | "dictation" | null;
  waiting: boolean;
  locked: boolean;
  pending: boolean;
  statusText: string;
  onStartHandsFree: () => void;
  onMicCheck: () => void;
  onMute: () => void;
  onEnd: () => void;
};

export function AssistantStage({
  status,
  mode,
  waiting,
  locked,
  pending,
  statusText,
  onStartHandsFree,
  onMicCheck,
  onMute,
  onEnd,
}: AssistantStageProps) {
  const handsFree = mode === "hands-free";
  const dictating = mode === "dictation";

  return (
    <section className={"voice-stage state-" + status} aria-labelledby="voice-heading">


      <div className="voice-meta">
        <span>SETU VOICE</span>
        <div className="voice-meta-actions">
          <span role="status" className="status-chip">
            <i />
            {statusText}
          </span>
        </div>
      </div>

      <div className="voice-center">
        <div className="avatar-resonance">
          <span className="resonance-ring ring-outer" aria-hidden="true" />
          <span className="resonance-ring ring-mid" aria-hidden="true" />
          <span className="resonance-ring ring-inner" aria-hidden="true" />
          <Avatar />
        </div>
        <h2 id="voice-heading">{mode === "mic-check" ? "Microphone check" : handsFree ? "Hands-free conversation" : "Talk to Setu"}</h2>
        <p>
          {mode === "mic-check" ? "Speak softly, then raise your pitch. Audio stays on this device." : handsFree
            ? "Speak when you’re ready. You can interrupt at any time."
            : "Ask a campus question out loud, or use the composer."}
        </p>
        {mode === "mic-check" ? <button className="button secondary" onClick={onEnd}>Stop microphone check</button> : handsFree ? (
          <div className="call-controls">
            <button className="button secondary" disabled={waiting} onClick={onMute}>
              {status === "muted" ? "Unmute" : "Mute"}
            </button>
            <button className="button end-button" onClick={onEnd}>
              {waiting ? "Cancel" : "End conversation"}
            </button>
          </div>
        ) : (
          <button
            className="button primary voice-cta"
            disabled={locked || dictating || waiting || pending}
            onClick={onStartHandsFree}
          >
            <span className="mic-disc"><MicIcon size={26} /></span> Start hands-free
          </button>
        )}
        {!mode && <button className="text-link" disabled={waiting || pending} onClick={onMicCheck}>Test microphone locally</button>}
      </div>

      <div className="voice-bottom">
        <span aria-hidden>◉</span>{" "}
        {(handsFree || mode === "mic-check") && !waiting && status !== "muted"
          ? "Microphone active"
          : status === "muted"
            ? "Microphone muted"
            : dictating && status === "listening"
              ? "Microphone active for dictation"
              : "Mic starts only when you choose"}
      </div>
    </section>
  );
}
