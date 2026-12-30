// Shape checks only the O and M recipes need. Plain values in, plain values out.
import { insist, periods, quantity } from "./recipe";
import type { Ink } from "./recipe";

/** The chart inks its largest mark, so there must be exactly one. */
export const oneLargest = (values: number[], what: string) => {
  const top = Math.max(...values);
  insist(
    top > 0 && values.filter((v) => v === top).length === 1,
    `Give one positive, untied largest ${what}.`
  );
};

/** Two names that are printed inside the plot on a phone. */
export const sideNames = (ink: Ink, max = 12): [string, string] => {
  const names = periods(ink);
  insist(
    names.every((n) => n.trim() !== "" && n.length <= max),
    `Keep each of options.labels to ${max} characters.`
  );

  return names;
};

export const amount = quantity.max(1e12);
