import { useState } from "react";

import { DURATION, easeTravel } from "../motion";
import { useFrame } from "../playback";

/*
 * How the bar race moves. Everything it draws comes from one set of figures a
 * frame, so its bars, values and rows never run on separate clocks.
 */

/** The slope of a series at each period: level at a turn and at both ends. */
const slopes = (values: readonly number[]) =>
  values.map((v, k) => {
    const before = v - (values[k - 1] ?? v);
    const after = (values[k + 1] ?? v) - v;

    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  });

/**
 * A series read at any point between its periods. It meets every value on its
 * period, flows through without stopping there, and never passes a peak the
 * data does not have.
 */
export const flowing = (values: readonly number[]) => {
  const slope = slopes(values);
  const last = values.length - 1;

  return (t: number) => {
    const k = Math.max(0, Math.min(last, Math.floor(t)));
    const next = Math.min(last, k + 1);
    const f = Math.max(0, Math.min(1, t - k));
    const g = 1 - f;

    return (
      values[k] * (1 + 2 * f) * g * g +
      slope[k] * f * g * g +
      values[next] * (1 + 2 * g) * f * f -
      slope[next] * g * f * f
    );
  };
};

/** The spring's pace, per ms: it arrives in about --hl-duration-change. */
const PACE = (2 * Math.PI) / (1.2 * DURATION.change);

/** Nearer its mark and slower than this, a spring has arrived. */
const ARRIVED = 0.0005;

interface Spring {
  at: number;
  speed: number;
}

/** One frame of a spring that never overshoots from rest. */
export const settle = (s: Spring, to: number, dt: number): Spring => {
  const off = s.at - to;
  const pull = s.speed + PACE * off;
  const decay = Math.exp(-PACE * dt);
  const left = (off + pull * dt) * decay;
  const speed = (s.speed - PACE * pull * dt) * decay;

  return Math.abs(left) < ARRIVED && Math.abs(speed) < ARRIVED * PACE
    ? { at: to, speed: 0 }
    : { at: to + left, speed };
};

/**
 * Follows `targets` on springs. A target that changes mid-move bends the
 * path and keeps its speed; `jump` goes straight there.
 */
export const useSettle = (targets: readonly number[], jump: boolean) => {
  const [springs, setSprings] = useState<readonly Spring[]>(() =>
    targets.map((at) => ({ at, speed: 0 }))
  );

  useFrame(!jump && targets.some((to, i) => springs[i]?.at !== to), (dt) => {
    setSprings((was) =>
      targets.map((to, i) => settle(was[i] ?? { at: to, speed: 0 }, to, dt))
    );
  });

  return jump ? targets : targets.map((to, i) => springs[i]?.at ?? to);
};

/**
 * Passes `now` through, except after `leap()`: then it travels from what was
 * last shown to wherever `now` has got to, so a seek or a replay is a move
 * rather than a cut.
 */
export const useLeap = (now: readonly number[], jump: boolean) => {
  const [from, setFrom] = useState<{
    age: number;
    figures: readonly number[];
  }>({ age: DURATION.change, figures: now });

  const share = jump ? 1 : easeTravel(from.age / DURATION.change);
  useFrame(share < 1, (dt) => {
    setFrom((was) => ({ ...was, age: was.age + dt }));
  });

  const shown = now.map((v, i) => {
    const start = from.figures[i] ?? v;

    return share === 1 ? v : start + (v - start) * share;
  });

  return {
    leap: () => {
      setFrom({ age: 0, figures: shown });
    },
    shown,
  };
};
