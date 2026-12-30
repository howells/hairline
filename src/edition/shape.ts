import { z } from "zod";

import {
  InvalidDrawingError,
  insist,
  label,
  day,
  quantity,
  unique,
} from "./recipe";
import type { Ink } from "./recipe";

/** A name that fits beside a mark on a phone. */
export const short = label.max(14);

export const table = <S extends z.ZodRawShape>(
  shape: S,
  min: number,
  max: number
) => z.array(z.strictObject(shape)).min(min).max(max);

export const distinct = <T>(values: T[]) => [...new Set(values)];

export const within = (n: number, min: number, max: number, what: string) => {
  insist(n >= min && n <= max, `Give ${min} to ${max} ${what}.`);
};

/** The emphasis option, which must name something in the rows. */
export const named = (emphasis: string | undefined, names: string[]) => {
  insist(
    emphasis === undefined || names.includes(emphasis),
    "options.emphasis must match a name in the rows."
  );

  return emphasis;
};

export const required = (value: string | undefined, what: string) => {
  if (value === undefined || value.trim() === "") {
    throw new InvalidDrawingError(`Give ${what}.`);
  }

  return value;
};

interface Cell<V> {
  column: string;
  row: string;
  value: V;
}

/** Flat cells as a complete matrix, in first-appearance order. */
export const grid = <V>(cells: Cell<V>[]) => {
  const rows = distinct(cells.map((c) => c.row));
  const cols = distinct(cells.map((c) => c.column));

  const at = new Map(
    cells.map((c) => [JSON.stringify([c.row, c.column]), c.value])
  );

  insist(at.size === cells.length, "Give at most one reading for each cell.");
  insist(
    cells.length === rows.length * cols.length,
    "Give exactly one row for every row and column pair."
  );

  const values = rows.map((r) =>
    cols.map((c) => {
      const value = at.get(JSON.stringify([r, c]));

      if (value === undefined) {
        throw new InvalidDrawingError(`Missing the cell ${r}, ${c}.`);
      }

      return value;
    })
  );

  return { cols, rows, values };
};

export const parts = (min: number, max: number) =>
  table({ label: short, value: quantity }, min, max);

export const cells = (max: number) =>
  table({ column: short, row: short, value: quantity }, 4, max);

export const links = (min: number, max: number) =>
  table(
    {
      source: label,
      sourceValue: quantity,
      target: label,
      targetValue: quantity,
      value: z.number().positive(),
    },
    min,
    max
  );

export const dated = (min: number, max: number) =>
  table({ date: day, value: z.number() }, min, max);

/** Index of options.emphasis among `names`; undefined when none was given. */
export const emphasisIn = (names: string[], { emphasis }: Ink) => {
  named(emphasis, names);

  return emphasis === undefined ? undefined : names.indexOf(emphasis);
};

export const selectedName = (names: string[], ink: Ink) => {
  const i = emphasisIn(names, ink);

  if (i === undefined) {
    throw new InvalidDrawingError(
      "Name the selected subject in options.emphasis."
    );
  }

  return names[i];
};

export const pair = ({ labels }: Ink, what: string): [string, string] => {
  if (labels === undefined || labels[0] === labels[1]) {
    throw new InvalidDrawingError(
      `Give ${what} as two different names in options.labels.`
    );
  }

  return labels;
};

/** The stated whole must be what the parts add to, within rounding. */
export const wholeOf = (values: number[], { unit }: Ink) => {
  const sum = values.reduce((a, b) => a + b, 0);
  insist(
    unit !== undefined && unit > 0 && Math.abs(sum - unit) <= unit * 0.005,
    "options.unit must state the whole, and the parts must add to it."
  );
};

export const increasing = (dates: string[]) => {
  insist(
    dates.every((d, i) => i === 0 || d > dates[i - 1]),
    "Order rows by date, one row per date."
  );
};

const DAY_MS = 86_400_000;

export const evenlySpaced = (dates: string[]) => {
  increasing(dates);
  const gap = (i: number) => Date.parse(dates[i]) - Date.parse(dates[i - 1]);
  insist(
    dates.every((_, i) => i === 0 || gap(i) === gap(1)),
    "Dates must be evenly spaced with no gaps."
  );
};

export const consecutiveDays = (dates: string[]) => {
  evenlySpaced(dates);
  insist(
    Date.parse(dates[1]) - Date.parse(dates[0]) === DAY_MS,
    "Give one row per consecutive day."
  );
};

interface Link {
  source: string;
  sourceValue: number;
  target: string;
  targetValue: number;
  value: number;
}

/** Nodes read off link rows. A node's size must agree on every row it is in. */
export const network = (data: Link[], maxNodes: number) => {
  const sizes = new Map<string, number>();

  for (const l of data) {
    for (const [id, size] of [
      [l.source, l.sourceValue],
      [l.target, l.targetValue],
    ] as const) {
      insist(
        (sizes.get(id) ?? size) === size,
        `Node "${id}" has two different sizes.`
      );
      sizes.set(id, size);
    }
  }

  insist(
    data.every((l) => l.source !== l.target),
    "A node cannot link to itself."
  );
  unique(data.map((l) => JSON.stringify([l.source, l.target].toSorted())));
  within(sizes.size, 3, maxNodes, "nodes");

  return {
    links: data.map(({ source, target, value }) => ({ source, target, value })),
    nodes: [...sizes].map(([id, value]) => ({ id, value })),
  };
};
