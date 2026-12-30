import { scaleLinear } from "d3-scale";
import type { ReactElement } from "react";
import { z } from "zod";

import { InvalidDrawingError, day, insist, recipe, unique } from "./recipe";
import type { DrawingOption, Ink, Recipe } from "./recipe";

/** A recipe over strict flat rows that refuses options it cannot draw. */
export const plate = <T>(
  guide: string,
  row: z.ZodType<T>,
  limits: { max: number; min?: number; takes?: DrawingOption[] },
  draw: (rows: T[], ink: Ink) => ReactElement
): Recipe =>
  recipe(
    guide,
    z
      .array(row)
      .min(limits.min ?? 1)
      .max(limits.max),
    limits.takes ?? [],
    draw
  );

export const name = (max: number) => z.string().trim().min(1).max(max);

export const dated = z.strictObject({ date: day, value: z.number() });

export const level = z.strictObject({
  date: day,
  value: z.number().nonnegative(),
});

export const multi = z.strictObject({
  date: day,
  series: name(14),
  value: z.number().nonnegative(),
});

export const toDate = (date: string) => new Date(`${date}T00:00:00Z`);

/** Dates for a time plot: ascending, and long enough to carry month labels. */
export const timeline = (dates: string[]) => {
  insist(
    dates.every((d, i) => i === 0 || d > dates[i - 1]),
    "Order rows by date, with one reading per date."
  );
  const out = dates.map(toDate);
  insist(
    out.length > 1 &&
      (out.at(-1)?.getTime() ?? 0) - out[0].getTime() >= 31 * 86_400_000,
    "Give at least 31 days of readings."
  );

  return out;
};

const monthIndex = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();

/** First-of-month dates with no month missing. */
export const monthly = (dates: string[]) => {
  const out = dates.map(toDate);
  insist(
    out.every(
      (d, i) =>
        d.getUTCDate() === 1 &&
        (i === 0 || monthIndex(d) - monthIndex(out[i - 1]) === 1)
    ),
    "Give consecutive months in order, each dated on the first."
  );

  return out;
};

/** date/series/value rows as aligned series, in order of first appearance. */
export const pivot = (
  rows: z.infer<typeof multi>[],
  limits: { max: number; min: number }
) => {
  const dates = [...new Set(rows.map((r) => r.date))];
  const names = [...new Set(rows.map((r) => r.series))];
  insist(
    names.length >= limits.min && names.length <= limits.max,
    `Give ${limits.min} to ${limits.max} series.`
  );
  insist(
    rows.every((r, i) => i === 0 || r.date >= rows[i - 1].date),
    "Order rows by date."
  );
  unique(rows.map((r) => `${r.date}|${r.series}`));
  insist(
    rows.length === dates.length * names.length,
    "Give every series a value on every date."
  );

  const values = new Map<string, number[]>(names.map((n) => [n, []]));

  for (const r of rows) {
    values.get(r.series)?.push(r.value);
  }

  const series = [...values].map(([key, own]) => ({ name: key, values: own }));

  return { dates, series };
};

/** A rounded scale that holds every value, and zero unless told otherwise. */
export const axis = (values: number[], zero = true) => {
  const all = zero ? [0, ...values] : values;

  const scale = scaleLinear()
    .domain([Math.min(...all), Math.max(...all)])
    .nice(4);

  const [low, high] = scale.domain();
  insist(high > low, "Give values that differ, so the chart has a scale.");

  return {
    domain: [low, high] satisfies [number, number],
    ticks: scale.ticks(4),
  };
};

/** The index of the emphasized date, or the chart's own resting point. */
export const restAt = (dates: string[], ink: Ink, fallback: number) => {
  if (ink.emphasis === undefined) {
    return fallback;
  }

  const at = dates.indexOf(ink.emphasis);
  insist(at !== -1, "options.emphasis must be one of the row dates.");

  return at;
};

/** Move the emphasized series first, where it takes the ink. */
export const leading = <T extends { name: string }>(series: T[], ink: Ink) => {
  if (ink.emphasis === undefined) {
    return series;
  }

  const lead = series.find((s) => s.name === ink.emphasis);

  if (lead === undefined) {
    throw new InvalidDrawingError(
      "options.emphasis must be one of the series names."
    );
  }

  return [lead, ...series.filter((s) => s !== lead)];
};

export const signed = (ink: Ink) => (v: number) => {
  if (v === 0) {
    return ink.format(0);
  }

  return `${v > 0 ? "+" : "−"}${ink.format(Math.abs(v))}`;
};
