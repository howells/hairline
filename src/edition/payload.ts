import { z } from "zod";

import { FORMAT_PRESETS, resolveFormat } from "../schema/format";
import { layersSchema } from "./compose-layers";
import { drawings } from "./index";
import type { Drawing } from "./index";

const name = z.string().trim().min(1).max(48);

export const optionsSchema = z.strictObject({
  emphasis: name
    .optional()
    .describe(
      "An exact label, key or date from the query when the drawing takes one."
    ),
  format: z
    .enum([...FORMAT_PRESETS, "exact"])
    .describe(
      "Use exact for precise decimals. percent takes fractions (0.12 prints 12%)."
    ),
  labels: z
    .tuple([name, name])
    .optional()
    .describe("Two names in order, usually the periods being compared."),
  layers: layersSchema
    .optional()
    .describe("Only for peak-and-run and weekday-exceptions."),
  unit: z
    .number()
    .positive()
    .optional()
    .describe("Only when specified by the drawing, e.g. quantity per tick."),
  unitNote: z
    .string()
    .trim()
    .min(1)
    .max(56)
    .describe(
      "What is measured and in what unit. Include the meaning of each mark if needed."
    ),
  yLabel: name
    .optional()
    .describe(
      "The second measure and unit, or caption specified by the drawing."
    ),
});

export type ChartOptions = z.infer<typeof optionsSchema>;

export const descriptor = (format: ChartOptions["format"]) =>
  format === "exact" ? { maximumFractionDigits: 10 } : format;

const observation = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null()])
);

export const sheetSchema = z.strictObject({
  observations: z.array(observation).min(1).max(731),
  options: optionsSchema,
});

export type Sheet = z.infer<typeof sheetSchema>;

export const onPaper = (
  id: Drawing,
  { observations, options }: Sheet,
  size: { height: number; width: number }
) =>
  drawings[id].draw(observations, {
    ...options,
    format: resolveFormat(descriptor(options.format)),
    height: size.height - 40,
    width: size.width,
  });
