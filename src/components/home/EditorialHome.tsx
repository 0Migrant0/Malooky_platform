"use client";

import { useEffect, useRef, type ReactNode } from "react";

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
const easeOutCubic = (value: number) => 1 - Math.pow(1 - value, 3);

const WIDE_QUERY = "(min-width: 1024px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const PROGRESS_KEYS = ["panel", "head", "art", "meta", "pin"] as const;
const CSS_VARIABLES = ["--ed-e", "--ed-head", "--ed-art", "--ed-meta", "--ed-x"] as const;
type ProgressKey = (typeof PROGRESS_KEYS)[number];
type Progress = Record<ProgressKey, number>;
const emptyProgress = (): Progress => ({ panel: 0, head: 0, art: 0, meta: 0, pin: 0 });

/**
 * Homepage-only editorial page transition controller.
 *
 * The layout work is done by sticky stages in CSS on desktop and normal flow
 * on tablet/mobile. This controller runs on every viewport where motion is
 * allowed:
 *  - reads scroll position in a single requestAnimationFrame pass,
 *  - eases every layer toward its scroll target for smooth, reversible motion,
 *  - writes the result to CSS custom properties on each scene,
 *  - updates the small page counter and progress rail,
 *  - cleans up every listener and frame on unmount or route change.
 *
 * It does not capture the wheel, touch or keyboard, so scrolling stays native
 * and naturally reverses when the visitor scrolls up.
 */
export default function EditorialHome({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const wide = window.matchMedia(WIDE_QUERY);
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY);
    const scenes = Array.from(root.querySelectorAll<HTMLElement>("[data-ed-scene]"));
    const targets = scenes.map(emptyProgress);
    const values = scenes.map(emptyProgress);

    let active = false;
    let primed = false;
    let dirty = true;
    let frame = 0;
    let lastTime = 0;
    let activeIndex = 0;
    let railTarget = 0;
    let railValue = 0;

    const headerHeight = () => {
      const header = document.querySelector<HTMLElement>(".site-header");
      return header ? header.getBoundingClientRect().height : 0;
    };

    const measure = () => {
      const viewport = window.innerHeight;
      const header = headerHeight();
      const stage = Math.max(1, viewport - header);
      const probe = header + stage * 0.5;
      // Desktop stages are pinned, so the transition spans the full stage.
      // On tablet/mobile the scene is in normal flow; finish the slide while
      // its top rises into the upper part of the viewport.
      const travel = wide.matches ? stage : Math.max(280, viewport * 0.65);

      // Read every rect first, then compute targets. One layout read per pass.
      const measured = scenes.map((scene) => ({ scene, rect: scene.getBoundingClientRect() }));

      let nextActive = 0;
      for (let index = 0; index < measured.length; index += 1) {
        const { rect } = measured[index];

        // 0 → 1 while the scene rises from the viewport bottom to the header.
        const entry = clamp01((viewport - rect.top) / travel);
        // 0 → 1 while the scene stays pinned, including the next scene's entry.
        const pin = clamp01((header - rect.top) / Math.max(1, rect.height - stage));
        // Every scene uses the same slide-up transition.
        const panel = 1 - Math.pow(1 - entry, 3);
        const head = easeOutCubic(clamp01((entry - 0.22) / 0.78));
        const art = easeOutCubic(clamp01((entry - 0.08) / 0.92));
        const meta = easeOutCubic(clamp01((entry - 0.5) / 0.5));

        targets[index].panel = panel;
        targets[index].head = head;
        targets[index].art = art;
        targets[index].meta = meta;
        targets[index].pin = pin;

        // The active page is the scene covering the middle of the stage.
        if (rect.top <= probe && rect.bottom > probe) nextActive = index;
      }
      activeIndex = nextActive;

      railTarget = (() => {
        const scrollable = document.documentElement.scrollHeight - viewport;
        return scrollable > 0 ? clamp01(window.scrollY / scrollable) : 0;
      })();

      if (counterRef.current) {
        counterRef.current.textContent = `${String(activeIndex + 1).padStart(2, "0")} / ${String(scenes.length).padStart(2, "0")}`;
      }

      // On first paint (and after a viewport change) start from the true position.
      if (!primed) {
        for (let index = 0; index < scenes.length; index += 1) {
          Object.assign(values[index], targets[index]);
        }
        railValue = railTarget;
        primed = true;
      }
    };

    const apply = () => {
      for (let index = 0; index < scenes.length; index += 1) {
        const scene = scenes[index];
        const progress = values[index];
        for (let keyIndex = 0; keyIndex < PROGRESS_KEYS.length; keyIndex += 1) {
          const key = PROGRESS_KEYS[keyIndex];
          scene.style.setProperty(CSS_VARIABLES[keyIndex], progress[key].toFixed(4));
        }
      }
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${railValue.toFixed(4)})`;
      }
    };

    const step = (now: number) => {
      frame = 0;
      if (!active) return;

      if (dirty) {
        measure();
        dirty = false;
      }

      // Time-based easing keeps the motion equally smooth at 60Hz and 120Hz.
      // A longer ease time (about 200ms) lets a wheel step glide instead of jumping.
      const elapsed = lastTime ? Math.min(100, Math.max(8, now - lastTime)) : 16;
      lastTime = now;
      const factor = 1 - Math.exp(-elapsed / 200);
      let moving = false;

      for (let index = 0; index < scenes.length; index += 1) {
        for (const key of PROGRESS_KEYS) {
          const delta = targets[index][key] - values[index][key];
          if (Math.abs(delta) > 0.0002) {
            values[index][key] += delta * factor;
            moving = true;
          } else {
            values[index][key] = targets[index][key];
          }
        }
      }

      const railDelta = railTarget - railValue;
      if (Math.abs(railDelta) > 0.0002) {
        railValue += railDelta * factor;
        moving = true;
      } else {
        railValue = railTarget;
      }

      apply();

      if (moving) {
        frame = window.requestAnimationFrame(step);
      } else {
        lastTime = 0;
      }
    };

    const requestFrame = () => {
      if (active && !frame) frame = window.requestAnimationFrame(step);
    };

    const onScroll = () => {
      if (!active) return;
      dirty = true;
      requestFrame();
    };

    const clear = () => {
      root.classList.remove("is-editorial-active");
      for (const scene of scenes) {
        for (const variable of CSS_VARIABLES) scene.style.removeProperty(variable);
      }
      if (fillRef.current) fillRef.current.style.transform = "scaleX(0)";
    };

    const sync = () => {
      if (!reduced.matches) {
        active = true;
        root.classList.add("is-editorial-active");
        primed = false;
        dirty = true;
        lastTime = 0;
        requestFrame();
      } else {
        active = false;
        if (frame) {
          window.cancelAnimationFrame(frame);
          frame = 0;
        }
        primed = false;
        dirty = false;
        lastTime = 0;
        clear();
      }
    };

    const onResize = () => {
      if (!active) return;
      dirty = true;
      requestFrame();
    };

    // Crossing the desktop breakpoint changes the layout model, so snap to
    // the new targets instead of easing from the old ones.
    const onBreakpoint = () => {
      if (!active) return;
      primed = false;
      dirty = true;
      lastTime = 0;
      requestFrame();
    };

    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    wide.addEventListener("change", onBreakpoint);
    reduced.addEventListener("change", sync);

    // Content or language changes can resize the scenes between scroll events.
    const observer = new ResizeObserver(onResize);
    observer.observe(root);

    return () => {
      active = false;
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      wide.removeEventListener("change", onBreakpoint);
      reduced.removeEventListener("change", sync);
      observer.disconnect();
      clear();
    };
  }, []);

  return (
    <div ref={rootRef} className="editorial-home">
      {children}
      <div className="ed-rail" aria-hidden="true">
        <span className="ed-rail-count" ref={counterRef} />
        <span className="ed-rail-track"><span className="ed-rail-fill" ref={fillRef} /></span>
      </div>
    </div>
  );
}
