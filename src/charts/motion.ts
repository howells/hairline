/*
 * The motion tokens from tokens.css, for the charts animated from script
 * (bar race, scatter morph, draw-in). Keep the two in step. Playback pace
 * (race speed, morph hold, draw-in length) belongs to each chart, not here.
 */

/** --hl-ease-travel, cubic-bezier(0.77, 0, 0.175, 1): ease-in-out-quart. */
export const easeTravel = (t: number) => {
  if (t <= 0 || t >= 1) {
    return Math.max(0, Math.min(1, t));
  }

  // Time is the Bezier's x coordinate. Invert x before evaluating y.
  let lo = 0;
  let hi = 1;
  let s = t;

  for (let i = 0; i < 30; i += 1) {
    const x =
      3 * (1 - s) ** 2 * s * 0.77 + 3 * (1 - s) * s ** 2 * 0.175 + s ** 3;

    if (x < t) {
      lo = s;
    } else {
      hi = s;
    }

    s = (lo + hi) / 2;
  }

  return 3 * (1 - s) * s ** 2 + s ** 3;
};

/** The --duration-* tokens, in ms. */
export const DURATION = {
  change: 400,
  enter: 600,
  grow: 800,
  hover: 150,
  long: 1200,
} as const;

/** The --stagger-* tiers: dense (hundreds), fine (dozens), mark (a handful), series (a few). */
export type StaggerTier = "dense" | "fine" | "mark" | "series";
