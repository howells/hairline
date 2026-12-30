// Guards shared by the F recipes: rung scales, cadence and option checks.
import { markLoss } from "../schema/selection/counting";
import { InvalidDrawingError, insist } from "./recipe";
import type { Ink } from "./recipe";

const DAY_MS = 86_400_000;

export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const scaleUnit = ({ unit }: Ink): number => {
  if (unit === undefined || !(unit > 0)) {
    throw new InvalidDrawingError(
      "Give a positive options.unit: the amount one rung counts."
    );
  }

  return unit;
};

/** The most rungs, at their 4px floor pitch, that stand inside the height. */
export const mostRungs = (height: number) =>
  Math.min(70, Math.floor((height - 90) / 4));

/** A rounded rung count stays within 10% of its value, and fits the plot. */
export const faithful = (
  rungs: number,
  value: number,
  unit: number,
  most: number
) => {
  const exact = Math.abs(value) / unit;

  insist(
    value === 0 ? rungs === 0 : Math.abs(rungs - exact) <= exact * 0.1 + 1e-9,
    `options.unit is too coarse to count ${value} within 10%.`
  );
  insist(
    rungs <= most,
    `options.unit is too fine: ${value} needs more than ${most} rungs.`
  );
};

export const counted = (values: number[], unit: number, most: number) => {
  const issue = markLoss(values, unit);

  if (issue !== null) {
    throw new InvalidDrawingError(issue);
  }

  for (const value of values) {
    faithful(Math.round(value / unit), value, unit, most);
  }
};

const monthsOf = (date: string) =>
  Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));

/** Dates in order at one step: equal days, or equal calendar months. */
export const cadence = (dates: string[]) => {
  insist(
    dates.every((d, i) => i === 0 || d > dates[i - 1]),
    "Order rows by date, oldest first."
  );

  const even = (at: (date: string) => number) =>
    dates.every(
      (d, i) =>
        i === 0 || at(d) - at(dates[i - 1]) === at(dates[1]) - at(dates[0])
    );

  insist(
    even((d) => Date.parse(d) / DAY_MS) ||
      (even(monthsOf) && new Set(dates.map((d) => d.slice(8))).size === 1),
    "Dates must be evenly spaced with no gaps."
  );
};
