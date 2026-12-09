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

function parseEvent(text: string): ServerEvent | "ready" | null {
  if (text.length > 65536) return null;
  try {
    const value = JSON.parse(text);
    if (!value || value.v !== 1) return null;
    if (value.type === "ready") return value.inputRate === 16000 && value.outputRate === 24000 ? "ready" : null;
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
    const url = new URL("/api/assistant/ws", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    let ready = false;
    let intentional = false;
    const timer = setTimeout(() => fail(new Error("Setu did not respond. Try again.")), 8000);
    const close = () => {
      intentional = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      socket.close();
    };
    function fail(error: Error) { close(); reject(error); }
    function abort() { fail(new DOMException("Cancelled", "AbortError")); }
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) { abort(); return; }
    socket.onopen = () => socket.send(JSON.stringify({ v: 1, type: "hello", inputRate: 16000, outputRate: 24000 }));
    socket.onmessage = ({ data }) => {
      if (typeof data !== "string") {
        if (ready && !intentional && data instanceof ArrayBuffer) handlers.audio(data);
        return;
      }
      const event = parseEvent(data);
      if (intentional || !event) return;
      if (!ready && event === "ready") {
        ready = true;
        clearTimeout(timer);
        resolve({
          send(payload) {
            if (socket.readyState !== WebSocket.OPEN) throw new Error("The assistant connection is closed.");
            socket.send(JSON.stringify({ v: 1, ...payload }));
          },
          frame(frame) {
            if (socket.readyState !== WebSocket.OPEN) return;
            if (socket.bufferedAmount > 64000) {
              close();
              handlers.disconnected(false);
              return;
            }
            socket.send(frame);
          },
          close,
        });
      } else if (ready && event !== "ready") handlers.event(event);
    };
    socket.onclose = ({ code }) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      if (intentional) return;
      if (!ready) reject(new Error(code === 4401 ? "Your session expired. Sign in again." : "The assistant service is unavailable."));
      if (ready || code === 4401) handlers.disconnected(code === 4401);
    };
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
