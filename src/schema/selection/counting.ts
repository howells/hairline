/** The most rungs one bar, or one gap, ever draws. */
const MAX_RUNGS = 500;

/**
 * The size of one rung: `unit` as given, raised if a count of `largest` units
 * would draw more rungs than a bar can show (a huge value, or a tiny unit).
 */
export const countingUnit = (unit: number, largest: number) =>
  Math.max(unit, largest / MAX_RUNGS);

/** A count may be approximate, but it cannot erase a value or imply a tie. */
export const markLoss = (values: readonly number[], unit: number) => {
  const marks = values.map((v) => Math.round(v / unit));

  if (marks.some((n, i) => n === 0 && values[i] !== 0)) {
    return "A positive value would disappear at this mark size.";
  }

  if (new Set(marks).size !== new Set(values).size) {
    return "Different values would have identical rung counts.";
  }

  return null;
};
