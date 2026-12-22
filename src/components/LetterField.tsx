"use client";

import { useEffect, useRef } from "react";

const GLYPHS = "ابتثجحخدذرزسشصضطظعغفقكلمنهوي".split("");

type Letter = {
  char: string;
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hz: number;
  z: number;
  vz: number;
  size: number;
  rot: number;
  vrot: number;
  spin: number;
  driftSpeed: number;
  phase: number;
  alpha: number;
};

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function buildLetters(count: number, width: number, height: number): Letter[] {
  const aspect = Math.max(0.5, width / Math.max(1, height));
  const cols = Math.max(4, Math.round(Math.sqrt(count * aspect)));
  const rows = Math.max(3, Math.ceil(count / cols));
  const base = Math.max(0.7, Math.min(1.35, height / 900));
  const letters: Letter[] = [];
  for (let i = 0; i < count; i += 1) {
    const col = i % cols;
    const row = Math.floor((i / cols) % rows);
    const gx = (col + 0.5) / cols;
    const gy = (row + 0.5) / rows;
    const hx = (gx * 2 - 1) * 1.22 + rand(-0.7, 0.7) * (2.4 / cols);
    const hy = (gy * 2 - 1) * 1.1 + rand(-0.7, 0.7) * (2.2 / rows);
    const hz = Math.random();
    letters.push({
      char: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
      hx,
      hy,
      x: hx,
      y: hy,
      vx: 0,
      vy: 0,
      hz,
      z: hz,
      vz: 0,
      size: rand(24, 56) * base * (1.25 - hz * 0.55),
      rot: rand(-0.25, 0.25),
      vrot: 0,
      spin: Math.random() < 0.5 ? -1 : 1,
      driftSpeed: rand(0.35, 0.85),
      phase: rand(0, Math.PI * 2),
      alpha: 0.12 + 0.3 * (1 - hz * 0.8),
    });
  }
  return letters;
}

/**
 * A field of 3D letters behind a page. The mouse pushes the letters
 * aside like sand, and they flow back into place when the pointer moves on.
 * The canvas is created in the browser only. Its work starts when the browser
 * is idle and stops while the canvas is off-screen or the tab is hidden.
 */
export default function LetterField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ctx: CanvasRenderingContext2D | null = null;
    let width = 0;
    let height = 0;
    let spreadX = 0;
    let spreadY = 0;
    let dpr = 1;
    let count = 0;
    let letters: Letter[] = [];
    let ready = false;
    let failed = false;
    let active = false;
    let visible = false;
    let needsResize = false;
    let frame = 0;
    let last = 0;
    let elapsed = 0;
    let cancelScheduled: (() => void) | null = null;

    // Pointer state, in CSS pixels relative to the viewport.
    const pointer = {
      active: false,
      tx: 0,
      ty: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    };

    const project = (letter: Letter) => {
      const s = 1 - 0.42 * letter.z;
      const cx = width / 2;
      const cy = height / 2;
      const px = pointer.active ? (pointer.x / width - 0.5) * 2 : 0;
      const py = pointer.active ? (pointer.y / height - 0.5) * 2 : 0;
      return {
        x: cx + letter.x * spreadX * s + px * 16 * (0.55 - letter.z),
        y: cy + letter.y * spreadY * s + py * 16 * (0.55 - letter.z),
        scale: s,
      };
    };

    const draw = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const letter of letters) {
        const p = project(letter);
        const depthAlpha = Math.max(0.06, letter.alpha * (0.7 + 0.3 * (1 - letter.z)));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(letter.rot);
        ctx.font = `700 ${Math.max(10, Math.round(letter.size * p.scale))}px "Amiri", "Alexandria", serif`;
        ctx.fillStyle = `rgba(17, 17, 17, ${depthAlpha.toFixed(3)})`;
        ctx.fillText(letter.char, 0, 0);
        ctx.restore();
      }
    };

    const step = (dt: number, t: number) => {
      // The pointer trails the real cursor a little, so fast moves drag the letters.
      const ease = 1 - Math.exp(-dt * 16);
      const prevX = pointer.x;
      const prevY = pointer.y;
      pointer.x += (pointer.tx - pointer.x) * ease;
      pointer.y += (pointer.ty - pointer.y) * ease;
      const instVx = dt > 0 ? (pointer.x - prevX) / dt : 0;
      const instVy = dt > 0 ? (pointer.y - prevY) / dt : 0;
      const velEase = 1 - Math.exp(-dt * 8);
      pointer.vx += (instVx - pointer.vx) * velEase;
      pointer.vy += (instVy - pointer.vy) * velEase;
      const speed = Math.hypot(pointer.vx, pointer.vy);
      const speedK = 0.55 + Math.min(1, speed / 1100) * 0.9;
      const radius = Math.min(width, height) * 0.24;

      for (const letter of letters) {
        const p = project(letter);

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          const reach = radius * (0.7 + 0.45 * p.scale);
          if (dist < reach) {
            const f = 1 - dist / reach;
            const f2 = f * f;
            const ux = dx / (dist || 0.001);
            const uy = dy / (dist || 0.001);
            const swirl = 0.5 * letter.spin;
            // Push away from the cursor, curl a little, and drag with the cursor.
            const axPx = (ux - uy * swirl) * f2 * 4200 * speedK + pointer.vx * 0.5 * f2;
            const ayPx = (uy + ux * swirl) * f2 * 4200 * speedK + pointer.vy * 0.5 * f2;
            letter.vx += (axPx / spreadX) * dt;
            letter.vy += (ayPx / spreadY) * dt;
            letter.vz -= f2 * 4.5 * speedK * dt;
            letter.vrot += swirl * f2 * 5 * dt;
          }
        }

        // Gentle sand drift around the home position.
        const tx = letter.hx + Math.sin(t * letter.driftSpeed + letter.phase) * 0.016;
        const ty = letter.hy + Math.cos(t * letter.driftSpeed * 0.8 + letter.phase * 1.3) * 0.016;

        // Spring back home with light damping, so the gap fills in smoothly.
        letter.vx += (tx - letter.x) * 8.5 * dt;
        letter.vy += (ty - letter.y) * 8.5 * dt;
        letter.vz += (letter.hz - letter.z) * 5 * dt;
        letter.vrot += (-letter.rot * 4 - letter.vrot * 1.6) * dt;
        const damp = Math.exp(-dt * 2.4);
        letter.vx *= damp;
        letter.vy *= damp;
        letter.vz *= Math.exp(-dt * 2.8);
        letter.vrot *= Math.exp(-dt * 2.2);

        letter.x += letter.vx * dt;
        letter.y += letter.vy * dt;
        letter.z += letter.vz * dt;
        letter.rot += letter.vrot * dt;
        if (letter.z < -0.3) letter.z = -0.3;
        if (letter.z > 1.15) letter.z = 1.15;
      }

      // Fade pointer velocity when the cursor stops.
      if (speed > 0.01) {
        const idleDamp = Math.exp(-dt * 6);
        if (instVx === 0 && instVy === 0) {
          pointer.vx *= idleDamp;
          pointer.vy *= idleDamp;
        }
      }
    };

    const loop = (now: number) => {
      if (!active) return;
      if (!last) last = now;
      const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
      last = now;
      elapsed += dt;
      step(dt, elapsed);
      draw();
      frame = requestAnimationFrame(loop);
    };

    const applyResize = () => {
      if (!ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      spreadX = width * 0.55;
      spreadY = height * 0.55;
      const nextCount = Math.max(70, Math.min(220, Math.round((width * height) / 8200)));
      if (Math.abs(nextCount - count) > 30) {
        count = nextCount;
        letters = buildLetters(count, width, height);
      }
      needsResize = false;
    };

    const init = () => {
      ctx = canvas.getContext("2d");
      if (!ctx) {
        failed = true;
        return false;
      }
      applyResize();
      pointer.tx = width / 2;
      pointer.ty = height / 2;
      pointer.x = width / 2;
      pointer.y = height / 2;
      ready = true;
      return true;
    };

    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      active = false;
      last = 0;
      pointer.active = false;
    };

    const cancelStart = () => {
      cancelScheduled?.();
      cancelScheduled = null;
    };

    const start = () => {
      if (!ctx) return;
      if (needsResize) applyResize();
      active = true;
      if (reduced) {
        draw();
        return;
      }
      last = 0;
      frame = requestAnimationFrame(loop);
    };

    // Defer the first frame until the browser is idle, so the page can paint first.
    const scheduleStart = () => {
      if (cancelScheduled) return;
      const run = () => {
        cancelScheduled = null;
        if (active || failed) return;
        if (!ready && !init()) return;
        start();
      };
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(run, { timeout: 1200 });
        cancelScheduled = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(run, 200);
        cancelScheduled = () => clearTimeout(id);
      }
    };

    const sync = () => {
      if (!visible || document.hidden || failed) {
        cancelStart();
        stop();
        return;
      }
      if (active) return;
      if (!ready) {
        scheduleStart();
        return;
      }
      start();
    };

    const onResize = () => {
      if (!active) {
        needsResize = true;
        return;
      }
      applyResize();
      if (reduced) draw();
    };

    const onPointer = (event: PointerEvent) => {
      if (!active || reduced || event.pointerType === "touch") return;
      pointer.active = true;
      pointer.tx = event.clientX;
      pointer.ty = event.clientY;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    // The canvas is fixed and fills the viewport, so it stays on screen while the page scrolls.
    // The observer is a guard for layouts that could clip or move it later.
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === "function") {
      observer = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        const next = entry.isIntersecting;
        if (next === visible) return;
        visible = next;
        sync();
      }, { rootMargin: "120px" });
      observer.observe(canvas);
    } else {
      visible = true;
      sync();
    }

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", sync);

    return () => {
      stop();
      cancelStart();
      observer?.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return <canvas ref={canvasRef} className="letter-field" aria-hidden="true" />;
}
