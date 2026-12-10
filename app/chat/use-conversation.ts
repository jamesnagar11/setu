"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { demo } from "../(Auth)/session";
import { questions } from "../campus";
import { VoiceAudio } from "./audio";
import { demoTransport, type Citation, type ServerEvent, type Status } from "./transport";

import { useSocketSession } from "./socket-provider";

export type Turn = { id: string; question: string; answer: string; sources?: Citation[]; verified?: boolean; interrupted?: boolean };
type Mode = "mic-check" | "hands-free" | "dictation" | null;

export function useConversation(onDictation: (text: string) => void, onExpired: () => void) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [mode, setMode] = useState<Mode>(null);
  const [notice, setNotice] = useState("");
  const [partial, setPartial] = useState("");
  const audio = useRef<VoiceAudio | null>(null);
  const currentStatus = useRef<Status>("idle");
  const currentMode = useRef<Mode>(null);
  const { socket, controller, opening, connectSocket } = useSocketSession();
  const voiceController = useRef<AbortController | null>(null);
  const capture = useRef("");
  const active = useRef("");
  const lastReply = useRef("");
  const replyText = useRef("");
  const recordingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const replyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const speech = useRef<SpeechSynthesisUtterance | null>(null);
  const playerPoll = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const demoIndex = useRef(0);

  const changeStatus = useCallback((next: Status) => { currentStatus.current = next; setStatus(next); }, []);
  const changeMode = useCallback((next: Mode) => { currentMode.current = next; setMode(next); }, []);
  const stopSound = useCallback(() => {
    audio.current?.stopPlayback();
    clearInterval(playerPoll.current);
    if (speech.current) {
      speech.current.onend = null;
      speech.current.onerror = null;
      window.speechSynthesis.cancel();
      speech.current = null;
    }
  }, []);

  const release = useCallback(() => {
    clearTimeout(recordingTimer.current);
    clearTimeout(replyTimer.current);
    controller.current?.abort();
    controller.current = null;
    voiceController.current?.abort();
    voiceController.current = null;
    opening.current = null;
    socket.current?.close();
    socket.current = null;
    stopSound();
    audio.current?.close();
    audio.current = null;
  }, [controller, opening, socket, stopSound]);

  const end = useCallback((next: Status = "idle") => {
    const interrupted = active.current;
    release();
    active.current = "";
    capture.current = "";
    lastReply.current = "";
    if (interrupted) setTurns(previous => previous.map(turn => turn.id === interrupted ? { ...turn, interrupted: true } : turn));
    setPartial("");
    changeMode(null);
    changeStatus(next);
  }, [changeMode, changeStatus, release]);

  useEffect(() => {
    const pageHide = () => end();
    window.addEventListener("pagehide", pageHide);
    return () => { window.removeEventListener("pagehide", pageHide); release(); };
  }, [end, release]);

  function rest() {
    changeStatus(currentMode.current === "hands-free" ? currentStatus.current === "muted" ? "muted" : "listening" : "idle");
  }

  function timeoutReply() {
    clearTimeout(replyTimer.current);
    replyTimer.current = setTimeout(() => {
      end("disconnected");
      setNotice("Setu took too long to respond. Start again or resend your question.");
    }, 20000);
  }

  function updateTurn(id: string, mutate: (turn: Turn) => Turn) {
    setTurns(previous => previous.map(turn => turn.id === id ? mutate(turn) : turn));
  }

  function interrupt(notifyServer: boolean) {
    const id = active.current || lastReply.current;
    stopSound();
    clearTimeout(replyTimer.current);
    active.current = "";
    lastReply.current = "";
    replyText.current = "";
    if (id) {
      updateTurn(id, turn => turn.sources === undefined ? { ...turn, interrupted: true } : turn);
      try { if (notifyServer) socket.current?.send({ type: "cancel", id }); } catch { end("disconnected"); }
    }
  }

  function playDemo(text: string) {
    const synth = window.speechSynthesis;
    const voice = synth?.getVoices().find(voice => voice.localService && /^en\b/i.test(voice.lang));
    if (!voice || !text || currentStatus.current === "muted") { rest(); return; }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.rate = 1.03;
    utterance.onend = utterance.onerror = () => {
      if (speech.current !== utterance) return;
      speech.current = null;
      rest();
    };
    speech.current = utterance;
    changeStatus("speaking");
    synth.speak(utterance);
  }

  function handle(event: ServerEvent) {
    if (event.type === "error") {
      if (event.id && ![active.current, capture.current, lastReply.current].includes(event.id)) return;
      end(event.code === "unauthenticated" ? "idle" : "disconnected");
      setNotice(event.message);
      if (event.code === "unauthenticated") onExpired();
      return;
    }
    if (event.type === "speech.start" && currentMode.current === "hands-free" && currentStatus.current !== "muted") {
      interrupt(false);
      active.current = event.id;
      replyText.current = "";
      changeStatus("listening");
      setTurns(previous => [...previous, { id: event.id, question: "", answer: "" }]);
      if (demo) timeoutReply();
      return;
    }
    if (event.type === "transcript" && event.id === capture.current && currentMode.current === "dictation") {
      setPartial(event.text);
      if (event.final) {
        clearTimeout(replyTimer.current);
        clearTimeout(recordingTimer.current);
        audio.current?.close();
        audio.current = null;
        capture.current = "";
        changeMode(null);
        changeStatus("idle");
        setPartial("");
        if (event.text.trim()) {
          onDictation(event.text.trim());
          setNotice(demo ? "Sample transcript added. Edit it before sending." : "Transcript added. Review it before sending.");
        } else setNotice("No speech was transcribed. Try again or type your question.");
      }
      return;
    }
    if (event.id !== active.current) return;
    switch (event.type) {
      case "transcript":
        if (demo) timeoutReply();
        updateTurn(event.id, turn => ({ ...turn, question: event.text }));
        if (event.final && !demo) {
          clearTimeout(replyTimer.current);
          active.current = "";
          if (!event.text.trim()) setTurns(previous => previous.filter(turn => turn.id !== event.id));
          if (currentStatus.current !== "muted") changeStatus("listening");
        } else if (event.final && currentStatus.current !== "muted") changeStatus("thinking");
        break;
      case "answer.delta":
        timeoutReply();
        replyText.current += event.text;
        updateTurn(event.id, turn => ({ ...turn, answer: turn.answer + event.text }));
        break;
      case "answer.end": {
        clearTimeout(replyTimer.current);
        lastReply.current = event.id;
        active.current = "";
        updateTurn(event.id, turn => ({ ...turn, sources: event.sources, verified: event.verified }));
        if (demo && currentMode.current === "hands-free") playDemo(replyText.current);
        else if (!audio.current?.playing) rest();
        break;
      }
      case "cancelled":
        interrupt(false);
        rest();
        break;
    }
  }

  async function transport() {
    if (socket.current) return socket.current;
    if (opening.current) return opening.current;
    const request = new AbortController();
    controller.current = request;
    const handlers = {
      event: handle,
      audio(frame: ArrayBuffer) {
        if (currentMode.current !== "hands-free" || !active.current || currentStatus.current === "muted") return;
        if (!audio.current?.play(frame)) {
          end("disconnected");
          setNotice("Audio playback fell behind. Start a new voice session.");
          return;
        }
        changeStatus("speaking");
        clearInterval(playerPoll.current);
        playerPoll.current = setInterval(() => {
          if (audio.current?.playing) return;
          clearInterval(playerPoll.current);
          if (!active.current) rest();
        }, 80);
      },
      disconnected(expired: boolean) {
        end(expired ? "idle" : "disconnected");
        setNotice(expired ? "Your session expired. Sign in to continue." : "Connection lost. Start again or resend your question.");
        if (expired) onExpired();
      },
    };
    const promise = demo ? Promise.resolve(demoTransport(handlers)) : connectSocket(handlers, request.signal);
    opening.current = promise;
    try {
      const connection = await promise;
      if (request.signal.aborted) { connection.close(); request.signal.throwIfAborted(); }
      socket.current = connection;
      return connection;
    } finally {
      if (opening.current === promise) opening.current = null;
    }
  }

  async function send(text: string) {
    if (active.current || currentMode.current === "dictation" || currentStatus.current === "connecting") return false;
    setNotice("");
    const id = crypto.randomUUID();
    if (!socket.current) changeStatus("connecting");
    let submitted = false;
    try {
      const connection = await transport();
      if (socket.current !== connection) return false;
      interrupt(true);
      active.current = id;
      replyText.current = "";
      connection.send({ type: "text", id, text });
      submitted = true;
      setTurns(previous => [...previous, { id, question: text, answer: "" }]);
      if (currentStatus.current !== "muted") changeStatus("thinking");
      timeoutReply();
      return true;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        end("disconnected");
        setNotice(error instanceof Error ? error.message : "The assistant is unavailable.");
      }
      return submitted;
    }
  }

  async function start(next: Exclude<Mode, null>) {
    if (currentMode.current || active.current || currentStatus.current === "connecting") return;
    setNotice("");
    changeMode(next);
    changeStatus("connecting");
    const voiceRequest = new AbortController();
    voiceController.current = voiceRequest;
    const id = crypto.randomUUID();
    capture.current = id;
    try {
      // Start the AudioContext in the click task, before network or permission awaits.
      const device = new VoiceAudio();
      audio.current = device;
      let transmitting = false;
      const ready = device.start(voiceRequest.signal, demo || next === "mic-check" ? undefined : frame => {
        if (transmitting && capture.current === id && currentStatus.current !== "muted") socket.current?.frame(frame);
      }, () => {
        if (capture.current !== id) return;
        end();
        setNotice("The microphone disconnected. Choose a microphone and try again.");
      });
      if (next === "mic-check") {
        await ready;
        if (capture.current === id) changeStatus("listening");
        return;
      }
      const [, connection] = await Promise.all([ready, transport()]);
      if (capture.current !== id || audio.current !== device) { device.close(); return; }
      connection.send({ type: "capture.start", id, mode: next });
      transmitting = true;
      changeStatus("listening");
      if (next === "dictation") recordingTimer.current = setTimeout(() => finishDictation(), 60000);
    } catch (error) {
      voiceRequest.abort();
      if (capture.current !== id) return;
      end();
      const message = error instanceof DOMException && error.name === "NotAllowedError"
        ? "Microphone access was denied. Allow microphone access in your browser or type your question."
        : error instanceof DOMException && error.name === "NotFoundError"
          ? "No microphone was found. Connect one or type your question."
          : error instanceof Error ? error.message : "Could not start your microphone.";
      setNotice(message);
    }
  }

  function finishDictation() {
    if (currentMode.current !== "dictation" || currentStatus.current !== "listening") return;
    clearTimeout(recordingTimer.current);
    voiceController.current = null;
    audio.current?.close();
    audio.current = null;
    try {
      socket.current?.send({ type: "capture.end", id: capture.current });
      changeStatus("thinking");
      timeoutReply();
    } catch {
      end("disconnected");
      setNotice("Could not finish dictation. Try again or type your question.");
    }
  }

  function mute() {
    if (currentMode.current !== "hands-free" || !audio.current || currentStatus.current === "connecting") return;
    const muted = currentStatus.current !== "muted";
    try {
      socket.current?.send({ type: "capture.mute", id: capture.current, muted });
      audio.current.setMuted(muted);
      if (muted) stopSound();
      changeStatus(muted ? "muted" : active.current ? "thinking" : "listening");
    } catch {
      end("disconnected");
      setNotice("The connection closed. Start another voice session.");
    }
  }

  const demoTick = useRef({ heard: false, lastSound: 0, firstSound: 0 });
  const sampleDemo = useRef<((level: number, now: number) => void) | null>(null);

  function sample(level: number, now: number) {
    const tick = demoTick.current;
    if (!demo || currentMode.current !== "hands-free" || currentStatus.current === "muted" || !audio.current) {
      tick.heard = false;
      return;
    }
    if (level > 0.027) {
      if (!tick.heard) tick.firstSound = now;
      tick.heard = true;
      tick.lastSound = now;
      if (now - tick.firstSound > 150 && (speech.current || active.current)) {
        interrupt(true);
        changeStatus("listening");
      }
    } else if (tick.heard && now - tick.lastSound > 680) {
      tick.heard = false;
      if (tick.lastSound - tick.firstSound > 140) {
        setNotice("Demo voice turns use sample questions.");
        void send(questions[demoIndex.current++ % questions.length].prompt);
      }
    }
  }

  useEffect(() => { sampleDemo.current = sample; });

  function clear() { end(); setTurns([]); setNotice(""); demoIndex.current = 0; }

  return { turns, status, mode, notice, partial, send, start, finishDictation, mute, end, clear, audio, sampleDemo };
}
