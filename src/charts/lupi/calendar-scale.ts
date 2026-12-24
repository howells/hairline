// React-free. The calendar's value steps, taken from the days themselves.

import { quantile, tickStep } from "d3-array";

import { HALFTONE_R } from "../texture-ids";

/** Halftone dot radius per step, quietest first: three clearly apart. */
export const STEP_RADII = [HALFTONE_R[0], HALFTONE_R[2], HALFTONE_R[4]];

/**
 * Where the steps break: the days' thirds, rounded to a readable figure, so
 * each step holds about as many days as the others. The busiest day and days
 * with none are drawn apart and don't count.
 */
export const thresholdsOf = (values: number[], max: number) => {
  const counted = values.filter((v) => v > 0 && v < max);
  const low = Math.min(...counted);
  const step = tickStep(low, max, 40);

  const breaks = STEP_RADII.slice(1).map(
    (_, k) =>
      Math.round(
        (quantile(counted, (k + 1) / STEP_RADII.length) ?? low) / step
      ) * step
  );

  return [...new Set(breaks)].filter((b) => b > low && b < max);
};

/** The step a day's count falls in: -1 for none, `breaks.length + 1` for the most. */
export const stepOf = (breaks: number[], max: number, v: number) => {
  if (v <= 0) {
    return -1;
  }

  if (v >= max) {
    return breaks.length + 1;
  }

  return breaks.filter((b) => v >= b).length;
};
