// JSON inputs shared by the gallery drawings. A formatter is data, never code.
import { z } from "zod";

import { formatSchema } from "../format";
import { noteShape, sharedShape } from "../options";

export const frame = {
  ...noteShape,
  fit: sharedShape.fit,
  height: z
    .number()
    .int()
    .min(120)
    .max(2000)
    .optional()
    .describe(
      "Requested height in CSS pixels. Content-led charts size themselves."
    ),
  idPrefix: sharedShape.idPrefix,
  table: sharedShape.table,
  title: sharedShape.title,
  width: z
    .number()
    .int()
    .min(240)
    .max(2400)
    .optional()
    .describe(
      "Fixed drawing width in CSS pixels. Omit to measure the container."
    ),
};

export const format = formatSchema
  .optional()
  .describe("Number format preset or Intl number format options.");

export const name = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .describe("A short name or identifier.");

export const label = name.describe("Name shown for this observation.");
export const value = z.number().describe("Reading in the stated unit.");

export const amount = value
  .nonnegative()
  .describe("Nonnegative quantity in the stated unit.");

export const positive = value
  .positive()
  .describe("Positive quantity in the stated unit.");

export const date = z.iso.date().describe("Calendar day, YYYY-MM-DD.");

export const pair = z
  .tuple([name, name])
  .describe("Names of the two series in display order.");

export const unit = positive.describe("Quantity represented by one mark.");

export const distinct = (keys: readonly (string | number)[]) =>
  new Set(keys).size === keys.length;
