import { io } from "socket.io-client";
import { API_BASE_URL } from "@/lib/auth/api";
import { useAuthStore } from "@/lib/auth/store";
import { questions, sources } from "../campus";

export type Citation = { title: string; url: string; section?: string; date?: string; office?: string };
export type Status = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "muted" | "disconnected";
export type ServerEvent =
  | { type: "speech.start"; id: string }
  | { type: "transcript"; id: string; text: string; final: boolean }
  | { type: "answer.delta"; id: string; text: string }
  | { type: "answer.end"; id: string; sources: Citation[]; verified: boolean }
  | { type: "cancelled"; id: string }
  | { type: "error"; id?: string; code: string; message: string };

type ClientEvent = { id: string } & (
  { type: "text"; text: string } |
  { type: "capture.start"; mode: "dictation" | "hands-free" } |
  { type: "capture.end" | "cancel" } |
  { type: "capture.mute"; muted: boolean }
);

export interface Transport {
  send(event: ClientEvent): void;
  frame(frame: ArrayBuffer): void;
  close(): void;
}

type Handlers = {
  event: (event: ServerEvent) => void;
  audio: (frame: ArrayBuffer) => void;
  disconnected: (expired: boolean) => void;
};

function validCitation(value: unknown): value is Citation {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (typeof item.title !== "string" || typeof item.url !== "string") return false;
  if (["section", "date", "office"].some(key => item[key] !== undefined && typeof item[key] !== "string")) return false;
  try { return new URL(item.url).protocol === "https:"; } catch { return false; }
}

function parseEvent(text: string): ServerEvent | null {
  if (text.length > 65536) return null;
  try {
    const value = JSON.parse(text);
    if (!value || value.v !== 1) return null;
    if (value.type === "error" && typeof value.message === "string" && typeof value.code === "string" &&
        (value.id === undefined || typeof value.id === "string")) return value;
    if (typeof value.id !== "string") return null;
    switch (value.type) {
      case "speech.start": case "cancelled": return value;
      case "transcript": return typeof value.text === "string" && typeof value.final === "boolean" ? value : null;
      case "answer.delta": return typeof value.text === "string" ? value : null;
      case "answer.end":
        return typeof value.verified === "boolean" && Array.isArray(value.sources)
          ? { ...value, sources: value.sources.filter(validCitation).slice(0, 12) } : null;
      default: return null;
    }
  } catch { return null; }
}

export function connect(handlers: Handlers, signal: AbortSignal): Promise<Transport> {
  return new Promise((resolve, reject) => {
    const store = useAuthStore.getState();
    const socket = io(API_BASE_URL, {
      auth: { accessToken: store.accessToken ?? "" },
      transports: ["polling"], withCredentials: true, reconnection: false, autoConnect: false,
      timeout: 8000,
    });
    let intentional = false;
    let ready = false;
    let frames: Uint8Array[] = [];
    const flush = () => {
      if (!frames.length || !socket.connected) return;
      const batch = new Uint8Array(frames.length * 640);
      frames.forEach((frame, index) => batch.set(frame, index * 640));
      frames = [];
      if (socket.io.engine.writeBuffer.length > 10) {
        close();
        handlers.event({
          type: "error",
          code: "audio_backpressure",
          message: "The connection could not keep up with microphone audio. Start hands-free again.",
        });
        return;
      }
      socket.emit("audio", batch.buffer);
    };
    const close = () => {
      intentional = true;
      frames = [];
      signal.removeEventListener("abort", abort);
      socket.disconnect();
    };
    function abort() {
      close();
      reject(new DOMException("Cancelled", "AbortError"));
    }
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    socket.on("connect", () => {
      ready = true;
      resolve({
        send(event) {
          if (event.type === "capture.mute" && event.muted) frames = [];
          else flush();
          if (!socket.connected) throw new Error("The assistant connection is closed.");
          socket.emit("control", event);
        },
        frame(frame) {
          if (!socket.connected || frame.byteLength !== 640) return;
          frames.push(new Uint8Array(frame));
          if (frames.length === 5) flush();
        },
        close,
      });
    });
    socket.on("assistant", value => {
      const event = parseEvent(JSON.stringify(value));
      // An auth failure may close the transport synchronously through the workspace.
      if (!intentional && event) handlers.event(event);
    });
    socket.on("connect_error", error => {
      if (intentional) return;
      const expired = error.message === "unauthenticated";
      close();
      reject(new Error(expired ? "Your session expired. Sign in again." : error.message));
      if (expired) handlers.disconnected(true);
    });
    socket.on("disconnect", () => {
      if (!intentional && ready) {
        close();
        handlers.disconnected(false);
      }
    });
    socket.connect();
  });
}

export function demoAnswer(text: string) {
  if (/scholarship|financial|aid|loan/i.test(text)) return {
    text: "Start with IIIT Bhagalpur’s Financial Assistance page for scholarship and education-loan information. Open the official page to check the requirements that apply to you.",
    source: sources.financial,
  };
  if (/campus|sabour|located/i.test(text)) return {
    text: "IIIT Bhagalpur operates from its permanent campus in Sabour, Bhagalpur. The institute’s About page has more information about the campus and its facilities.",
    source: sources.campus,
  };
  if (/form|download/i.test(text)) return {
    text: "The institute’s Downloads page is a good starting point for forms. For a particular process, also check the notice from the office that issued it.",
    source: sources.downloads,
  };
  if (/academic|notice|calendar|registration/i.test(text)) return {
    text: "Check the institute’s News and Notices page for published announcements. Open the original notice to confirm any dates or instructions.",
    source: sources.news,
  };
  return { text: "The demo has a small set of campus answers. Try asking about academic notices, scholarships, the permanent campus, or forms.", source: undefined };
}

export function demoTransport(handlers: Handlers): Transport {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const captures = new Map<string, "dictation" | "hands-free">();
  function answer(id: string, text: string) {
    const reply = demoAnswer(text);
    const chunks = reply.text.match(/.{1,18}(?:\s|$)|\S+/g) ?? [reply.text];
    let index = 0;
    function next() {
      if (index < chunks.length) {
        handlers.event({ type: "answer.delta", id, text: chunks[index++] });
        timers.set(id, setTimeout(next, 45));
        return;
      }
      timers.delete(id);
      handlers.event({ type: "answer.end", id, verified: Boolean(reply.source), sources: reply.source ? [reply.source] : [] });
    }
    timers.set(id, setTimeout(next, 320));
  }
  return {
    send(event) {
      if (event.type === "text") answer(event.id, event.text);
      if (event.type === "capture.start") captures.set(event.id, event.mode);
      if (event.type === "capture.end" && captures.get(event.id) === "dictation") {
        captures.delete(event.id);
        timers.set(event.id, setTimeout(() => {
          timers.delete(event.id);
          handlers.event({ type: "transcript", id: event.id, text: questions[0].prompt, final: true });
        }, 350));
      }
      if (event.type === "cancel") {
        clearTimeout(timers.get(event.id));
        timers.delete(event.id);
        handlers.event({ type: "cancelled", id: event.id });
      }
    },
    frame() {},
    close() { timers.forEach(clearTimeout); timers.clear(); captures.clear(); },
  };
}
