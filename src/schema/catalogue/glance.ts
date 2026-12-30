import { z } from "zod";

import {
  amount,
  date,
  distinct,
  format,
  frame,
  label,
  name,
  positive,
  value,
} from "./fields";
import {
  names,
  index,
  chosen,
  text,
  parts,
  positiveParts,
  graphFields,
  validGraph,
  tree,
  dated,
  ordered,
  rows,
  sameLength,
  race,
  matrix,
  rankData,
  sankey,
} from "./glance-fields";

export const glanceSchemas = {
  "aggregate-sankey": z
    .strictObject({
      ...frame,
      data: sankey.describe("Ordered sources, targets and observed flows."),
      format,
      highlight: chosen,
      totals: z
        .boolean()
        .optional()
        .describe("Show node totals when flows are complete."),
      unit: text.describe("Flow unit."),
    })
    .refine(
      (p) => p.highlight === undefined || p.data.sources.includes(p.highlight),
      "Highlight must name a source."
    ),
  "bar-race": z
    .strictObject({
      ...frame,
      data: race.describe("Series aligned to periods."),
      format,
      highlight: chosen,
    })
    .refine(
      (p) =>
        p.highlight === undefined ||
        p.data.series.some((s) => s.label === p.highlight),
      "Highlight must name a series."
    ),
  "big-slice": z
    .strictObject({
      ...frame,
      data: z
        .array(
          z.strictObject({
            intensity: positive.describe("Radius-driving intensity."),
            label,
            share: positive.describe("Share of the whole."),
          })
        )
        .min(2)
        .max(8)
        .describe("Parts and their intensities."),
      format,
      formatShare: format,
      highlight: index,
      intensityLabel: text.describe("Words after intensity values."),
      noun: text.describe("What the shares count."),
      ringFormat: format,
      rings: z
        .array(positive)
        .min(1)
        .max(5)
        .optional()
        .describe("Intensity reference rings."),
    })
    .refine(
      (p) =>
        distinct(p.data.map((d) => d.label)) &&
        p.data.every(
          (d) => d.share / p.data.reduce((s, x) => s + x.share, 0) >= 0.01
        ) &&
        (p.highlight === undefined || p.highlight < p.data.length),
      "Use distinct visible slices and a valid highlight."
    ),
  "chunky-bars": z
    .strictObject({ ...frame, data: parts(), format, highlight: index })
    .refine(
      (p) => p.highlight === undefined || p.highlight < p.data.length,
      "Highlight is outside data."
    ),
  "circular-graph": z
    .strictObject({
      ...frame,
      ...graphFields,
      format,
      highlight: chosen,
      selected: name.optional().describe("Initially selected node."),
    })
    .refine(
      validGraph,
      "Provide a connected network with valid distinct nodes and links."
    ),
  "diverging-bar": z
    .strictObject({
      ...frame,
      alertLosses: z
        .boolean()
        .optional()
        .describe("Draw losses in the alert colour."),
      data: z
        .array(z.strictObject({ label, value }))
        .min(2)
        .max(12)
        .describe("Signed differences from a shared reference."),
      format,
      highlight: index,
    })
    .refine(
      (p) =>
        distinct(p.data.map((d) => d.label)) &&
        p.data.some((d) => d.value > 0) &&
        p.data.some((d) => d.value < 0) &&
        (p.highlight === undefined || p.highlight < p.data.length),
      "Use distinct labels, both signs and a valid highlight."
    ),
  "dot-waffle": z
    .strictObject({ ...frame, data: positiveParts, format, highlight: index })
    .refine(
      (p) => p.highlight === undefined || p.highlight < p.data.length,
      "Highlight is outside data."
    ),
  "draw-in": z
    .strictObject({
      ...frame,
      caption: text.describe("Caption for the total."),
      data: z
        .array(z.strictObject({ date, value: amount }))
        .min(2)
        .max(400)
        .describe("Ordered running totals."),
      format,
    })
    .refine(
      (p) =>
        ordered(p.data) &&
        p.data.every((d, i) => i === 0 || d.value >= p.data[i - 1].value) &&
        (p.data.at(-1)?.value ?? 0) > 0,
      "Totals must be ordered, nondecreasing and end above zero."
    ),
  "dynamic-stream": z
    .strictObject({
      ...frame,
      data: z
        .array(dated)
        .min(10)
        .max(120)
        .describe("Evenly spaced observations ending at the latest reading."),
      format,
    })
    .refine(
      (p) =>
        ordered(p.data) &&
        p.data.every(
          (d, i) =>
            i < 2 ||
            Date.parse(d.date) - Date.parse(p.data[i - 1].date) ===
              Date.parse(p.data[1].date) - Date.parse(p.data[0].date)
        ) &&
        p.data.some((d) => d.value !== 0),
      "Use evenly spaced observations with a nonzero value."
    ),
  "force-graph": z
    .strictObject({
      ...frame,
      ...graphFields,
      format,
      selected: name
        .optional()
        .describe("Initially selected node; omit for the unselected view."),
    })
    .refine(
      (p) =>
        validGraph(p) &&
        p.nodes.filter(
          (n) => n.value === Math.max(...p.nodes.map((x) => x.value))
        ).length === 1,
      "Provide a connected network with one largest node."
    ),
  "jitter-strip": z
    .strictObject({
      ...frame,
      axisLabel: text.describe("Axis caption, including the anchor."),
      data: z
        .array(
          z.strictObject({
            label,
            names: z
              .array(name)
              .min(3)
              .max(120)
              .optional()
              .describe("Names aligned to samples."),
            values: z.array(value).min(3).max(120).describe("Sample values."),
          })
        )
        .min(1)
        .max(5)
        .describe("Groups of named or unnamed samples."),
      format,
      hero: z
        .array(name)
        .max(20)
        .optional()
        .describe("Sample names to highlight."),
      highlight: index,
      median: z.boolean().optional().describe("Whether to draw median ticks."),
      unit: text.describe("Sample unit."),
    })
    .refine(
      (p) =>
        distinct(p.data.map((d) => d.label)) &&
        p.data.every(
          (d) => d.names === undefined || d.names.length === d.values.length
        ) &&
        (p.highlight === undefined || p.highlight < p.data.length) &&
        (p.hero === undefined ||
          p.hero.every((n) =>
            p.data.some((d) => d.names?.includes(n) ?? false)
          )),
      "Align names, groups and highlights."
    ),
  "matrix-heat-glance": z
    .strictObject({
      ...frame,
      data: matrix.describe("Complete row and column matrix."),
      domain: z
        .tuple([value, value])
        .optional()
        .describe("Value domain for the ordered screens."),
      format,
      highlight: z
        .tuple([z.number().int().nonnegative(), z.number().int().nonnegative()])
        .optional()
        .describe("Hero cell as row and column indices."),
      keyUnit: text.describe("Key unit."),
      unit: text.describe("Value unit."),
    })
    .refine(
      (p) =>
        (p.domain === undefined ||
          (p.domain[0] < p.domain[1] &&
            p.data.values.every((r) =>
              r.every(
                (v) => v >= (p.domain?.[0] ?? 0) && v <= (p.domain?.[1] ?? 0)
              )
            ))) &&
        (p.highlight === undefined ||
          (p.highlight[0] < p.data.rows.length &&
            p.highlight[1] < p.data.columns.length)),
      "Domain must cover the matrix and highlight must be inside it."
    ),
  "pictorial-bar": z
    .strictObject({
      ...frame,
      data: parts(),
      format,
      highlight: index,
      unit: positive.describe("Quantity represented by one glyph."),
    })
    .refine(
      (p) =>
        Math.max(...p.data.map((d) => d.value)) / p.unit <= 30 &&
        (p.highlight === undefined || p.highlight < p.data.length),
      "Use at most 30 glyphs per row and a valid highlight."
    ),
  "rainfall-dual-area": z
    .strictObject({
      ...frame,
      data: z
        .array(
          z.strictObject({
            date,
            input: amount.describe("Input reading."),
            output: amount.describe("Output reading."),
          })
        )
        .min(2)
        .max(120)
        .describe("Daily input and output readings."),
      formatInput: format,
      formatOutput: format,
      inputName: text.describe("Name of the input series."),
      inputUnit: text.describe("Unit of input readings."),
      outputName: text.describe("Name of the output series."),
      outputUnit: text.describe("Unit of output readings."),
    })
    .refine(
      (p) =>
        ordered(p.data) &&
        p.data.every(
          (d, i) =>
            i === 0 ||
            Date.parse(d.date) - Date.parse(p.data[i - 1].date) === 86_400_000
        ) &&
        p.data.some((d) => d.input > 0) &&
        p.data.some((d) => d.output > 0),
      "Use consecutive days with positive readings in both series."
    ),
  "rank-strip": z
    .strictObject({
      ...frame,
      data: rankData.describe("Ranks for each period."),
      highlight: chosen,
    })
    .refine(
      (p) =>
        p.highlight === undefined ||
        p.data.series.some((s) => s.label === p.highlight),
      "Highlight must name a series."
    ),
  "scatter-morph": z
    .strictObject({
      ...frame,
      data: z
        .array(
          z.strictObject({
            label,
            value: positive.describe("Additive size."),
            x: value.describe("X coordinate."),
            y: value.describe("Y coordinate."),
          })
        )
        .min(3)
        .max(20)
        .describe("Items with coordinates and sizes."),
      format,
      formatX: format,
      formatY: format,
      unit: text.describe("Size unit."),
      xLabel: text.describe("X axis label."),
      yLabel: text.describe("Y axis label."),
    })
    .refine(
      (p) => distinct(p.data.map((d) => d.label)),
      "Labels must be distinct."
    ),
  "single-axis": z
    .strictObject({
      ...frame,
      columns: names(2, 24).describe("Column labels in order."),
      data: rows.describe("Rows of measurements aligned to columns."),
      format,
      highlight: index,
      ticks: z
        .array(z.number().int().nonnegative())
        .max(24)
        .optional()
        .describe("Column indices to label."),
      unit: text.describe("Measurement unit."),
      zone: text.describe("Time zone or axis context."),
    })
    .refine(
      (p) =>
        sameLength(p.data, p.columns.length) &&
        p.data.every((r) => r.values.every((v) => v > 0)) &&
        (p.highlight === undefined || p.highlight < p.data.length) &&
        (p.ticks === undefined || p.ticks.every((i) => i < p.columns.length)),
      "Align positive values and indices to the columns."
    ),
  "stagger-wave": z
    .strictObject({
      ...frame,
      data: z.array(dated).min(2).max(120).describe("Ordered daily readings."),
      format,
      highlight: index,
      unit: text.describe("Reading unit."),
    })
    .refine(
      (p) =>
        ordered(p.data) &&
        p.data.every(
          (d, i) =>
            i === 0 ||
            Date.parse(d.date) - Date.parse(p.data[i - 1].date) === 86_400_000
        ) &&
        p.data.some((d) => d.value !== 0) &&
        (p.highlight === undefined || p.highlight < p.data.length),
      "Use consecutive nonzero readings and a valid highlight."
    ),
  "tree-lr": z
    .strictObject({
      ...frame,
      data: tree.describe("Root and nested branches, up to three levels deep."),
      highlight: chosen,
      noun: text.describe("What the leaves represent."),
    })
    .refine(
      (p) =>
        p.highlight === undefined ||
        p.data.children.some((c) => c.name === p.highlight),
      "Highlight must name a top-level branch."
    ),
  violin: z
    .strictObject({
      ...frame,
      data: z
        .array(
          z.strictObject({
            label,
            values: z
              .array(amount)
              .min(10)
              .max(500)
              .describe("Raw nonnegative samples."),
          })
        )
        .min(2)
        .max(8)
        .describe("Sample groups."),
      format,
      highlight: index,
      lowIsBest: z
        .boolean()
        .optional()
        .describe("Whether a lower median is better."),
      noun: text.describe("What the samples represent."),
      unit: text.describe("Measurement unit."),
    })
    .refine(
      (p) =>
        distinct(p.data.map((d) => d.label)) &&
        p.data.every((d) => new Set(d.values).size >= 3) &&
        (p.highlight === undefined || p.highlight < p.data.length),
      "Each distinct group needs three different values and a valid highlight."
    ),
};
