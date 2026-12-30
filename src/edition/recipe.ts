// A drawing is a function of a checked SQL result and the type on the page.
// Keep functions, JSX and example data out of an edition's stored JSON.
import type { ReactElement } from "react";
import { z } from "zod";

import type { Layers } from "./compose-layers";

export type Row = Record<string, number | string | null>;

export interface Ink {
  emphasis?: string;
  format: (n: number) => string;
  height: number;
  labels?: [string, string];
  layers?: Layers;
  unit?: number;
  unitNote: string;
  width: number;
  yLabel?: string;
}

export interface Recipe {
  draw: (rows: Row[], ink: Ink) => ReactElement;
  guide: string;
}

export class InvalidDrawingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidDrawingError";
  }
}

export const insist = (ok: boolean, message: string) => {
  if (!ok) {
    throw new InvalidDrawingError(message);
  }
};

const OPTIONS = ["emphasis", "labels", "layers", "unit", "yLabel"] as const;

export type DrawingOption = (typeof OPTIONS)[number];

// Options that leave no mark must not appear as evidence for the judge.
export const checkOptions = (
  options: Pick<Ink, DrawingOption>,
  takes: DrawingOption[]
) => {
  for (const key of OPTIONS) {
    insist(
      options[key] === undefined || takes.includes(key),
      `This chart does not take options.${key}.`
    );
  }
};

export const recipe = <T>(
  guide: string,
  schema: z.ZodType<T[]>,
  takes: DrawingOption[],
  draw: (rows: T[], ink: Ink) => ReactElement
): Recipe => ({
  draw: (rows, ink) => {
    checkOptions(ink, takes);

    return draw(schema.parse(rows), ink);
  },
  guide,
});

export const label = z.string().trim().min(1).max(32);
export const quantity = z.number().nonnegative();
export const day = z.iso.date();

export const unique = (values: (number | string)[]) => {
  insist(
    new Set(values).size === values.length,
    "Use distinct labels or keys."
  );
};

export const periods = ({ labels }: Ink): [string, string] => {
  if (labels === undefined || labels[0] === labels[1]) {
    throw new InvalidDrawingError(
      "Give the two different period names in options.labels."
    );
  }

  return labels;
};
