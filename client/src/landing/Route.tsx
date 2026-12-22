import { useRef } from "react";
import { SampleResume } from "../components/SampleResume";
import { steps } from "./steps";
import { clamp01, position, usePinned, useSize, within } from "./scroll";

/** The resume travels a route through four stops: sideways on wide screens, downwards on phones. */
export function Route() {
  const box = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const p = usePinned(box, steps.length);
  const q = position(p, steps.length, 0.6);
  const { w, h } = useSize(stage);
  const wide = w >= 640 && w > h;
  const along = wide ? w : h;
  const across = wide ? h : w;
  // Where the resume and the words sit on the screen, as a share of it.
  const at = wide ? 0.68 : 0.33;
  const text = wide ? 0.25 : 0.79;
  const swing = wide ? 0.33 : 0.4;
  const wave = (d: number) =>
    across * (0.5 + swing * Math.cos((Math.PI * (d - text * along)) / along));
  // On phones the road starts above the scene, coming in from the left below the headline.
  const lead = wide ? 0 : -150;
  const path = (d: number) => (d < 0 && !wide ? wave(d) - 0.0045 * d * d : wave(d));
  const here = (q + at) * along;
  const end = (steps.length - 1 + at) * along;
  const points = Array.from({ length: 241 }, (_, i) => {
    const d = lead + ((end - lead) * i) / 240;
    const c = path(d);
    return wide ? `${d.toFixed(1)},${c.toFixed(1)}` : `${c.toFixed(1)},${d.toFixed(1)}`;
  }).join(" ");
  // On phones the page may not leave the screen, however far the route swings.
  const half = Math.min(w * 0.64, h * 0.46) / 2;
  const pageX = Math.min(w - half - 14, Math.max(half + 14, path(here)));
  const slope = (path(here + 20) - path(here - 20)) / 40;
  const move = -q * along;
  const total = along * steps.length;
  const score = within(p, 2) * clamp01(1 - (q - 2) * 2);
  const sent = within(p, 3);
  const size = wide ? { w: total, h } : { w, h: total };
  return (
    <section ref={box} aria-label="How it works" className="h-[520svh]">
      <div
        ref={stage}
        className={`sticky top-0 h-svh bg-scene ${wide ? "overflow-hidden" : "[clip-path:inset(-160px_0_0_0)]"}`}
      >
        <div
          className="absolute top-0 left-0"
          style={{
            width: size.w,
            height: size.h,
            transform: wide
              ? `translate3d(${String(move)}px,0,0)`
              : `translate3d(0,${String(move)}px,0)`,
          }}
        >
          <svg
            aria-hidden="true"
            width={size.w}
            height={size.h}
            className="absolute inset-0 overflow-visible"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <defs>
              <clipPath id="travelled">
                <rect y={lead} width={wide ? here : size.w} height={wide ? size.h : here - lead} />
              </clipPath>
            </defs>
            <polyline points={points} stroke="var(--color-road)" strokeWidth={wide ? 46 : 30} />
            <polyline
              points={points}
              stroke="var(--color-route)"
              strokeWidth={wide ? 14 : 10}
              clipPath="url(#travelled)"
            />
            {steps.map((s, i) => {
              const d = (i + at) * along;
              return (
                <circle
                  key={s.title}
                  cx={wide ? d : path(d)}
                  cy={wide ? path(d) : d}
                  r={wide ? 30 : 20}
                  fill="var(--color-stop)"
                />
              );
            })}
          </svg>
          {steps.map((s, i) => {
            const low = i % 2 === 0; // where the route runs beside this stop's words
            return (
              <div
                key={s.title}
                className="absolute"
                style={{
                  opacity: clamp01(1.25 - Math.abs(q - i) * 1.9),
                  ...(wide
                    ? {
                        left: i * w + w * 0.06,
                        width: w * 0.36,
                        ...(low ? { top: h * 0.12 } : { bottom: h * 0.12 }),
                      }
                    : {
                        top: (i + 0.68) * h,
                        width: w * 0.68,
                        ...(low ? { left: 16 } : { right: 16 }),
                      }),
                }}
              >
                <h3 className="text-[clamp(1.6rem,min(7.4vw,4.4svh),2.2rem)] leading-[1.05] font-bold text-brand-600 lg:text-[clamp(2.4rem,4.3vw,4.6rem)]">
                  {s.title}
                </h3>
                <p className="mt-2 text-base leading-snug text-ink lg:mt-5 lg:max-w-md lg:text-xl">
                  {s.text}
                </p>
              </div>
            );
          })}
        </div>
        <div
          aria-hidden="true"
          className="absolute top-0 left-0"
          style={{
            transform: `translate3d(${String(wide ? at * w : pageX)}px, ${String(wide ? path(here) : at * h)}px, 0)`,
          }}
        >
          <div
            className="absolute w-[min(64vw,46svh)] -translate-1/2 side:w-[min(31vw,58svh)]"
            style={{ rotate: `${String(slope * (wide ? 7 : -7) * (1 - sent))}deg` }}
          >
            <SampleResume
              filled={within(p, 0)}
              written={within(p, 1)}
              matched={score}
              accepted={within(p, 2)}
              size="text-[min(2.35vw,1.65svh)] side:text-[min(1.12vw,2svh)]"
              className="rounded-3xl shadow-[0_18px_40px_#0c241930]"
            />
            <div
              className="absolute -right-2 -bottom-12 grid size-28 max-lg:side:size-20 place-content-center rounded-full bg-route text-center text-on-accent lg:-right-14 lg:-bottom-12 lg:size-44"
              style={{ scale: String(score) }}
            >
              <b className="text-5xl max-lg:side:text-3xl leading-none lg:text-7xl">
                {Math.round(64 * within(p, 2))}
              </b>
              <span className="text-sm max-lg:side:text-xs font-semibold lg:text-lg">
                out of 100
              </span>
            </div>
            <p
              className="absolute inset-x-0 -bottom-6 mx-auto w-max rounded-full bg-panel px-5 py-3 max-lg:side:py-1.5 max-lg:side:text-xs font-semibold text-on-panel lg:text-lg"
              style={{ scale: String(sent) }}
            >
              Sana-Malik.pdf, ready to send
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
