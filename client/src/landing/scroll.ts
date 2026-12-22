import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);

/** Progress through a tall section whose content stays pinned: 0 to `steps`, both directions. */
export function usePinned(ref: RefObject<HTMLElement | null>, steps: number) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (!ref.current) return;
      const { top, height } = ref.current.getBoundingClientRect();
      const stage = ref.current.firstElementChild?.clientHeight ?? innerHeight;
      const now = clamp01(-top / Math.max(1, height - stage)) * steps;
      // Reduced motion: each step is shown finished, with nothing in between.
      setP(
        reduced.matches ? Math.min(steps - 1, Math.floor(now)) + 0.6 : Math.round(now * 500) / 500,
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    schedule();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
    };
  }, [ref, steps]);
  return p;
}

/** Which step is showing: rests on a step, then moves to the next in the last part of it. */
export function position(p: number, steps: number, rest = 0.62) {
  const i = Math.min(steps - 1, Math.floor(p));
  return i === steps - 1 ? i : i + ease(clamp01((p - i - rest) / (1 - rest)));
}

/** One step's own change, finished while the step is resting. */
export const within = (p: number, i: number) => clamp01((p - i + 0.08) / 0.55);

/** An element's size, kept up to date. */
export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 1200, h: 800 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
    };
    read();
    const seen = new ResizeObserver(read);
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, [ref]);
  return size;
}
