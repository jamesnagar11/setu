"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { VoiceAudio } from "./audio";
import type { Status } from "./transport";

export function Horizon({
  audio,
  workspaceRef,
  status,
  enabled,
  sampleDemo,
}: {
  audio: RefObject<VoiceAudio | null>;
  workspaceRef: RefObject<HTMLDivElement | null>;
  status: Status;
  enabled: boolean;
  sampleDemo: RefObject<((level: number, now: number) => void) | null>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const speaking = status === "speaking";
    const muted = status === "muted";
    let width = 0;
    let height = 0;
    let frame = 0;
    let phaseClock = 0;
    let previousTime = 0;
    const waveform = new Float32Array(1024);
    const surface = new Float32Array(161);
    let swell = 0;
    let groundPitch = 0.25;
    let groundTone = 0.25;
    let level = 0;
    let pitch = 0.25;
    let tone = 0.25;
    const bands = { low: 0, mid: 0, high: 0 };

    function applyCssVars(motion: number, currentPitch: number, currentTone: number, time: number) {
      const stage = element?.parentElement;
      const root = workspaceRef.current;
      const hue = speaking
        ? 172 - currentPitch * 22
        : 226 - currentPitch * 42 + currentTone * 14;
      const vibFreq = 0.025 + currentPitch * 0.045;
      const vibAmp = motion > 0.04 && !reduced.matches ? motion * 1.65 : 0;
      const vx = Math.sin(time * vibFreq) * vibAmp;
      const vy = Math.cos(time * vibFreq * 1.37) * vibAmp * 0.8;

      stage?.style.setProperty("--voice-edge", motion.toFixed(3));
      if (root) {
        root.style.setProperty("--voice-level", motion.toFixed(3));
        root.style.setProperty("--voice-pitch", currentPitch.toFixed(3));
        root.style.setProperty("--voice-tone", currentTone.toFixed(3));
        root.style.setProperty("--voice-hue", hue.toFixed(1));
        root.style.setProperty("--voice-vibrate-x", `${vx.toFixed(2)}px`);
        root.style.setProperty("--voice-vibrate-y", `${vy.toFixed(2)}px`);
      }
    }

    function paint(time: number) {
      if (!context) return;
      const dt = Math.min(0.05, Math.max(0, time - previousTime) / 1000);
      previousTime = time;
      const mic = enabled && !muted ? audio.current?.measure() : undefined;
      const output = enabled && speaking ? audio.current?.measure(true) : undefined;
      const measured = output && output.level > (mic?.level ?? 0) ? output : mic;
      // Align each trace to a rising crossing so pitch is visible without random frame jitter.
      if (measured) audio.current?.readWaveform(waveform, measured === output);
      let crossing = 1;
      while (crossing < 512 && !(waveform[crossing - 1] <= 0 && waveform[crossing] > 0)) crossing++;
      const gain = 1 / Math.max(0.035, (measured?.level ?? 0) * 2.5);
      const traceBlend = -Math.expm1(-dt / 0.24);
      for (let i = 0; i < surface.length; i++) {
        const center = crossing + i * 3;
        const sample = (waveform[Math.max(0, center - 6)] + 2 * waveform[center] + waveform[center + 6]) / 4;
        const value = measured ? sample * gain : 0;
        surface[i] += (Math.max(-1, Math.min(1, value)) - surface[i]) * traceBlend;
      }
      const target = measured ? Math.min(1, Math.sqrt(Math.max(0, measured.level - 0.0015)) * 3.3) : 0;
      level += (target - level) * (target > level ? 0.28 : 0.11);
      bands.low += ((measured?.low ?? 0) - bands.low) * 0.18;
      bands.mid += ((measured?.mid ?? 0) - bands.mid) * 0.18;
      bands.high += ((measured?.high ?? 0) - bands.high) * 0.18;

      if (measured && measured.pitchHz > 0 && measured.clarity > 0.45) {
        pitch += (measured.pitchNorm - pitch) * 0.22;
      } else {
        pitch += (0.25 - pitch) * 0.04;
      }
      if (measured && measured.level > 0.002) {
        tone += (measured.centroid - tone) * 0.18;
      } else {
        tone += (0.25 - tone) * 0.05;
      }

      const motion = reduced.matches ? 0 : level;
      // Give the ground inertia while the lighting follows the original voice signal.
      swell += (motion - swell) * -Math.expm1(-dt / (motion > swell ? 0.19 : 0.48));
      const harmonicBlend = -Math.expm1(-dt / 0.38);
      groundPitch += (pitch - groundPitch) * harmonicBlend;
      groundTone += (tone - groundTone) * harmonicBlend;
      const excursion = Math.min(height * 0.09, 58) * swell;
      applyCssVars(motion, pitch, tone, time);


      const hue = speaking ? 172 - pitch * 22 : 226 - pitch * 42 + tone * 14;
      const sat = Math.round(68 + tone * 24);
      const light = Math.round(46 + pitch * 10);
      const base = height * 1.04;
      context.clearRect(0, 0, width, height);

      const glow = context.createRadialGradient(width / 2, base, 0, width / 2, base, width * 0.68);
      glow.addColorStop(0, `hsla(${hue}, ${sat}%, ${light}%, ${0.14 + motion * 0.34})`);
      glow.addColorStop(0.65, `hsla(${hue + 14}, ${sat}%, ${light + 8}%, ${0.03 + motion * 0.08})`);
      glow.addColorStop(1, "transparent");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);

      phaseClock += dt * (0.44 + swell * (1.15 + groundPitch * 2.2));
      const rows = width < 600 ? 26 : 42;
      const columns = width < 500 ? 78 : 164;
      for (let row = 0; row < rows; row++) {
        const depth = row / (rows - 1);
        const radius = 0.85 + depth * 1.2 + swell * (1.9 + bands.high * 2);
        context.fillStyle = `hsla(${hue + depth * (22 + groundTone * 38)},76%,${49 + depth * 8}%,${0.32 + depth * 0.34 + swell * 0.30})`;
        context.beginPath();
        for (let column = -1; column <= columns; column++) {
          const drift = Math.sin(phaseClock * 0.45 + depth * 4) * 0.48;
          const t = (column + drift + (row % 2) * 0.5) / columns;
          const arch = Math.sin(Math.PI * t);
          const wave = Math.sin(t * (10 + groundPitch * 23) + depth * 5 - phaseClock);
          const overtone = Math.sin(t * (24 + groundTone * 38) - depth * 8 + phaseClock * 1.3);
          const y = base - height * (0.11 + arch * 0.27) * (1 - depth)
            + wave * (3 + swell * (14 + bands.low * 18))
            + overtone * (1.6 + swell * (4 + bands.mid * 12))
            + surface[Math.min(160, Math.max(0, Math.round(t * 160)))] * excursion * (1 - depth * .72);
          const x = t * width;
          const shard = radius * (1.6 + 1.2 * Math.sin(column * 19 + row * 7)) * (1 + swell * 2);
          const tilt = Math.sin(phaseClock + column * 2 + row) * swell * (2 + groundTone * 7);
          context.moveTo(x - shard, y + radius);
          context.lineTo(x + shard, y - radius * (1 + tone) + tilt);
          context.lineTo(x + radius, y + radius);
          context.closePath();
        }
        context.fill();
      }
      // Continuous wavefronts make small changes in vocal energy visible at a glance.
      for (let line = 0; line < 6; line++) {
        context.beginPath();
        for (let i = 0; i <= 160; i++) {
          const t = i / 160;
          const crest = Math.sin(t * Math.PI);
          const carrier = Math.sin(t * (12 + groundPitch * 36) - phaseClock + line * 0.4);
          const y = base - height * (.11 + crest * .27) + line * 3
            + surface[i] * excursion + carrier * (4 + swell * 21) + Math.sin(t * 53 + phaseClock) * swell * groundTone * 12;
          if (i === 0) context.moveTo(0, y);
          else context.lineTo(t * width, y);
        }
        context.strokeStyle = `hsla(${hue + line * 5},80%,54%,${.32 + swell * .45})`;
        context.lineWidth = 1 + swell;
        context.stroke();
      }
      // Mirror the live signal into both screen edges; keep the reading area clear.
      for (const side of [0, 1]) {
        context.beginPath();
        for (let i = 0; i <= 160; i++) {
          const inset = 2 + motion * (7 + 17 * (1 + surface[i])) + 2 * Math.sin(i / 12 + phaseClock);
          const x = side ? width - inset : inset;
          const y = i * height / 160;
          if (i === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.strokeStyle = `hsla(${hue + tone * 38},80%,52%,${.08 + motion * .66})`;
        context.lineWidth = 1 + motion * 2;
        context.stroke();
      }
    }

    function draw(time: number) {
      paint(time);
      frame = requestAnimationFrame(draw);
    }

    function schedule() {
      cancelAnimationFrame(frame);
      paint(0);
      if (!reduced.matches && !document.hidden) {
        frame = requestAnimationFrame(draw);
      }
    }

    function resize() {
      if (!element || !context) return;
      const bounds = element.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const ratio = Math.min(window.devicePixelRatio, 1.75);
      element.width = width * ratio;
      element.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      schedule();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(element);
    reduced.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    const sensing =
      enabled && !muted
        ? setInterval(() => {
            if (!document.hidden) {
              sampleDemo.current?.(audio.current?.measure().level ?? 0, performance.now());
            }
          }, 50)
        : undefined;
    resize();

    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
      clearInterval(sensing);
      cancelAnimationFrame(frame);
      applyCssVars(0, 0.25, 0.25, 0);
    };
  }, [audio, enabled, sampleDemo, status, workspaceRef]);

  return <canvas className="horizon" ref={canvas} aria-hidden="true" />;
}
