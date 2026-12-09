"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { VoiceAudio } from "./audio";
import type { Status } from "./transport";

export function Horizon({ audio, status, enabled, sampleDemo }: {
  audio: RefObject<VoiceAudio | null>;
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
    let level = 0;
    const bands = { low: 0, mid: 0, high: 0 };

    function paint(time: number) {
      if (!context) return;
      const measured = enabled && !muted ? audio.current?.measure(speaking) : undefined;
      const target = measured ? Math.min(1, measured.level * 6) : 0;
      level += (target - level) * (target > level ? 0.27 : 0.1);
      bands.low += ((measured?.low ?? 0) - bands.low) * 0.17;
      bands.mid += ((measured?.mid ?? 0) - bands.mid) * 0.17;
      bands.high += ((measured?.high ?? 0) - bands.high) * 0.17;
      const motion = reduced.matches ? 0 : level;
      element?.parentElement?.style.setProperty("--voice-edge", motion.toFixed(3));
      const color = speaking ? "40,132,125" : "38,83,197";
      const base = height * .96;
      context.clearRect(0, 0, width, height);

      const glow = context.createRadialGradient(width / 2, base, 0, width / 2, base, width * .64);
      glow.addColorStop(0, "rgba(" + color + "," + (.13 + motion * .27) + ")");
      glow.addColorStop(.75, "rgba(" + color + ",.025)");
      glow.addColorStop(1, "transparent");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);
      for (let layer = 0; layer < 14; layer++) {
        context.beginPath();
        const offset = layer / 13;
        for (let point = 0; point <= 100; point++) {
          const t = point / 100;
          const curve = Math.sin(t * Math.PI);
          const phase = time / 420 + offset * 2.8;
          const ripple = Math.sin(t * 19 + phase) * (4 + bands.low * 22)
            + Math.sin(t * 43 - phase * 1.2) * bands.mid * 12
            + Math.sin(t * 83 + phase * 1.6) * bands.high * 7;
          const y = base - (30 + offset * height * .43) * curve - offset * height * .11
            + ripple * motion * (0.24 + curve);
          if (point === 0) context.moveTo(t * width, y);
          else context.lineTo(t * width, y);
        }
        context.strokeStyle = "rgba(" + color + "," + (.10 + offset * .19 + motion * .21) + ")";
        context.lineWidth = .65 + offset * .35;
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
      if (enabled && !muted && !reduced.matches && !document.hidden) frame = requestAnimationFrame(draw);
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
    const sensing = enabled && !muted ? setInterval(() => {
      if (!document.hidden) sampleDemo.current?.(audio.current?.measure().level ?? 0, performance.now());
    }, 50) : undefined;
    resize();
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
      clearInterval(sensing);
      cancelAnimationFrame(frame);
    };
  }, [audio, enabled, sampleDemo, status]);
  return <canvas className="horizon" ref={canvas} aria-hidden="true" />;
}
