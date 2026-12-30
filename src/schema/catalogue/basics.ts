import { z } from "zod";

import {
  amount,
  date,
  distinct,
  format,
  frame,
  label,
  name,
  pair,
  positive,
  unit,
  value,
} from "./fields";

const common = { ...frame, format };

const highlight = z
  .int()
  .nonnegative()
  .optional()
  .describe("Index of the ink row, starting at zero.");

const labelled = { ...common, highlight };

const counts = {
  ...labelled,
  unit: unit.optional().describe("Amount per rung. Defaults to one."),
};

const part = z.strictObject({ label, value: amount });

const rowNames = (rows: { label: string }[]) =>
  distinct(rows.map((d) => d.label));

const names = (max: number) =>
  z.array(name).min(2).max(max).refine(distinct, "Use distinct names.");

const rowExists = (p: { data: unknown[]; highlight?: number }) =>
  p.highlight === undefined || p.highlight < p.data.length;

const missingRow = {
  error: "Highlight an existing row by its zero-based index.",
  path: ["highlight"],
};

const every = z
  .int()
  .positive()
  .optional()
  .describe("Label every nth position.");

const inOrder = (dates: string[]) =>
  dates.every((day, i) => i === 0 || day > dates[i - 1]);

const positiveSum = (rows: { value: number }[]) =>
  rows.some((d) => d.value > 0);

const shares = z
  .array(part)
  .min(2)
  .max(10)
  .refine(rowNames, "Use distinct labels.")
  .refine(positiveSum, "The whole must be positive.");

const matrix = z
  .strictObject({
    columns: names(52).describe("Column headings from left to right."),
    rows: names(24).describe("Row headings from top to bottom."),
    values: z
      .array(z.array(amount).min(2).max(52))
      .min(2)
      .max(24)
      .describe("One row per heading and a reading for each column."),
  })
  .refine(
    (d) =>
      d.values.length === d.rows.length &&
      d.values.every((row) => row.length === d.columns.length),
    "Match the rows and columns to the matrix."
  );

const bin = z.strictObject({
  count: amount.describe("Count in this bin."),
  x0: value.describe("Lower boundary."),
  x1: value.describe("Upper boundary."),
});

const bins = z
  .array(bin)
  .min(2)
  .max(64)
  .refine((rows) => {
    const [first] = rows;

    if (first === undefined) {
      return false;
    }

    const span = first.x1 - first.x0;

    return (
      span > 0 &&
      rows.every(
        (b, i) =>
          (i === 0 || b.x0 === rows[i - 1].x1) &&
          Math.abs((b.x1 - b.x0) / span - 1) < 1e-8
      )
    );
  }, "Supply contiguous bins of equal positive width.")
  .refine(
    (rows) => rows.some((row) => row.count > 0),
    "Supply at least one observation."
  );

const box = z
  .strictObject({
    label,
    min: amount.describe("Low whisker."),
    q1: amount.describe("Lower quartile."),
    median: amount.describe("Median."),
    q3: amount.describe("Upper quartile."),
    max: amount.describe("High whisker."),
    outliers: z
      .array(amount)
      .max(100)
      .optional()
      .describe("Individual points beyond the whiskers."),
  })
  .refine(
    (d) =>
      d.min <= d.q1 &&
      d.q1 <= d.median &&
      d.median <= d.q3 &&
      d.q3 <= d.max &&
      (d.outliers ?? []).every((v) => v < d.min || v > d.max),
    "Order the five statistics and put outliers outside the whiskers."
  );

const change = z.strictObject({
  label,
  total: z
    .boolean()
    .optional()
    .describe(
      "Draw a total from zero, carrying the running sum if value is omitted."
    ),
  value: value.optional().describe("Signed change or explicit total."),
});

const steps = z
  .array(change)
  .min(2)
  .max(16)
  .refine(rowNames, "Use distinct step labels.")
  .refine((rows) => {
    let level = 0;

    return rows.every((row, i) => {
      if (row.total === true) {
        if (i === 0) {
          level = row.value ?? 0;

          return level >= 0;
        }

        return row.value === undefined || Math.abs(row.value - level) <= 1e-9;
      }

      if (row.value === undefined) {
        return false;
      }

      level += row.value;

      return level >= 0;
    });
  }, "Give each change a value. Totals must match the nonnegative running sum.");

const histogram = { ...common, labelEvery: every, unit: counts.unit };

const candle = z
  .strictObject({
    close: value.describe("Closing level."),
    date,
    high: value.describe("Period high."),
    low: value.describe("Period low."),
    open: value.describe("Opening level."),
  })
  .refine(
    (d) =>
      d.low <= Math.min(d.open, d.close) && Math.max(d.open, d.close) <= d.high,
    "Low and high must contain open and close."
  );

// The native charts allocate a mark per rung. Bound work before constructing any marks.
const bounded = (values: number[], size = 1) =>
  values.every((v) => Math.abs(v) / size <= 500);

const tooMany = "Increase unit so each reading takes at most 500 rungs.";

const waterfall = z
  .strictObject({
    ...counts,
    data: steps.describe(
      "Opening total, signed changes and subtotals in order."
    ),
  })
  .refine(rowExists, missingRow)
  .refine((p) => {
    let level = 0;

    return p.data.every((d) => {
      level = d.total === true ? (d.value ?? level) : level + (d.value ?? 0);

      return bounded([level], p.unit);
    });
  }, tooMany);

const panel = z
  .strictObject({
    name,
    values: z
      .array(amount.nullable())
      .min(2)
      .max(366)
      .describe(
        "Readings aligned to labels. Use null for an unobserved value."
      ),
  })
  .refine(
    (p) => p.values.some((v) => v !== null),
    "A panel needs an observation."
  );

const facets = z
  .strictObject({
    ...common,
    data: z
      .array(panel)
      .min(2)
      .max(12)
      .describe("Named panels in display order. All use one scale."),
    labels: names(366).describe(
      "Shared dates (YYYY-MM-DD) for area panels or category labels for bars."
    ),
    mark: z
      .enum(["area", "bars"])
      .describe("Plot a dated area or categorical rung bars in each panel."),
    hero: name.optional().describe("The panel to emphasise by name."),
    unit: counts.unit,
  })
  .refine(
    (p) =>
      distinct(p.data.map((d) => d.name)) &&
      p.data.every((d) => d.values.length === p.labels.length),
    "Use unique panel names and align all readings to the labels."
  )
  .refine(
    (p) => p.hero === undefined || p.data.some((d) => d.name === p.hero),
    "Name an existing panel."
  )
  .refine(
    (p) =>
      p.mark === "bars"
        ? p.labels.length <= 24
        : p.unit === undefined &&
          inOrder(p.labels) &&
          p.labels.every((d) => date.safeParse(d).success),
    "Supply up to 24 bar labels or ascending ISO dates without a rung unit for areas."
  );

export const basicsSchemas = {
  "tick-donut": z
    .strictObject({
      ...labelled,
      data: shares.describe("Parts of one whole in a common unit."),
      unit: name.optional().describe("Name of the unit shown with the total."),
      center: z
        .strictObject({ caption: name, value: name })
        .optional()
        .describe("Optional centre value and its caption."),
    })
    .refine(rowExists, missingRow),
  "tick-rows": z
    .strictObject({
      ...counts,
      data: z
        .array(part)
        .min(1)
        .max(30)
        .refine(rowNames, "Use distinct labels.")
        .describe("One nonnegative count per row."),
    })
    .refine(rowExists, missingRow)
    .refine(
      (p) =>
        bounded(
          p.data.map((d) => d.value),
          p.unit
        ),
      tooMany
    ),
  "paired-rungs": z
    .strictObject({
      ...counts,
      periods: pair,
      data: z
        .array(
          z.strictObject({
            label,
            previous: amount.describe("First period total."),
            current: amount.describe("Second period total."),
          })
        )
        .min(1)
        .max(12)
        .refine(rowNames, "Use distinct labels.")
        .describe("Matched totals for each category."),
    })
    .refine(rowExists, missingRow)
    .refine(
      (p) =>
        bounded(
          p.data.flatMap((d) => [d.current, d.previous]),
          p.unit
        ),
      tooMany
    ),
  "stacked-rungs": z
    .strictObject({
      ...counts,
      series: names(6).describe("Names of the parts from bottom to top."),
      data: z
        .array(
          z.strictObject({
            label,
            parts: z
              .array(amount)
              .min(2)
              .max(6)
              .describe("One magnitude per named series."),
          })
        )
        .min(1)
        .max(8)
        .refine(rowNames, "Use distinct labels.")
        .describe("One ordered stack per category."),
    })
    .refine(rowExists, missingRow)
    .refine(
      (p) => p.data.every((d) => d.parts.length === p.series.length),
      "Each stack needs one part per series."
    )
    .refine(
      (p) =>
        bounded(
          p.data.map((d) => d.parts.reduce((a, b) => a + b, 0)),
          p.unit
        ),
      tooMany
    ),
  "rung-waterfall": waterfall,
  "dot-heat": z
    .strictObject({
      ...common,
      data: matrix.describe("Rectangular matrix of intensities."),
      labelEvery: every,
      highlight: z
        .tuple([z.int().nonnegative(), z.int().nonnegative()])
        .optional()
        .describe("Zero-based row and column of the ink cell."),
    })
    .refine(
      (p) =>
        p.highlight === undefined ||
        (p.highlight[0] < p.data.rows.length &&
          p.highlight[1] < p.data.columns.length),
      "Highlight a cell inside the matrix."
    ),
  "tick-gauge": z.strictObject({
    ...common,
    data: z
      .strictObject({ target: positive.describe("Goal."), value: amount })
      .refine((d) => d.value <= d.target, "A dial cannot show overshoot.")
      .describe("Progress and target in the same unit."),
    labels: z
      .strictObject({ done: name, left: name })
      .optional()
      .describe("Labels for completed and remaining amounts."),
    sweep: z.number().min(90).max(320).optional().describe("Arc in degrees."),
    ticks: z
      .int()
      .min(2)
      .max(200)
      .optional()
      .describe("Number of marks on the full dial."),
  }),
  "nested-treemap": z
    .strictObject({
      ...common,
      data: z
        .array(
          z.strictObject({
            name,
            children: z
              .array(z.strictObject({ name, value: positive }))
              .min(1)
              .max(40)
              .refine(
                (a) => distinct(a.map((d) => d.name)),
                "Name each leaf once within its group."
              )
              .describe("Named positive leaf areas."),
          })
        )
        .min(1)
        .max(16)
        .refine((a) => distinct(a.map((d) => d.name)), "Use distinct groups.")
        .describe("Groups with leaf weights. Omit parent totals."),
      highlight: name.optional().describe("Unique name of the ink leaf."),
    })
    .refine(
      (p) =>
        p.highlight === undefined ||
        p.data.flatMap((g) => g.children.filter((c) => c.name === p.highlight))
          .length === 1,
      "Name one unique leaf."
    ),
  "rung-histogram": z
    .strictObject({
      ...histogram,
      data: bins.describe(
        "Equal-width intervals with counts, including empty bins."
      ),
      formatX: format,
      marker: value
        .nullable()
        .optional()
        .describe("Reference value, or null to hide the median."),
      markerLabel: name
        .optional()
        .describe("Label for a custom reference value."),
    })
    .refine(
      (p) =>
        bounded(
          p.data.map((d) => d.count),
          p.unit
        ),
      tooMany
    )
    .refine(
      (p) =>
        p.marker === undefined ||
        p.marker === null ||
        (p.markerLabel !== undefined &&
          p.marker >= p.data[0].x0 &&
          p.marker <= (p.data.at(-1)?.x1 ?? -Infinity)),
      "Supply a label and an in-range value for a custom marker."
    ),
  "tick-box": z.strictObject({
    ...common,
    data: z
      .array(box)
      .min(1)
      .max(16)
      .refine(rowNames, "Use distinct labels.")
      .describe("Ordered whiskers, quartiles and optional outliers."),
    darkest: z
      .enum(["low", "high"])
      .optional()
      .describe("End of the distribution in ink."),
  }),
  "stream-ribbon": z.strictObject({
    ...common,
    yearly: z
      .boolean()
      .optional()
      .describe("Label the time axis by year only."),
    data: z
      .strictObject({
        dates: z
          .array(date)
          .min(2)
          .max(731)
          .refine(inOrder, "Dates must increase."),
        series: z
          .array(
            z.strictObject({ name, values: z.array(amount).min(2).max(731) })
          )
          .min(2)
          .max(16),
      })
      .refine(
        (d) =>
          distinct(d.series.map((s) => s.name)) &&
          d.series.every(
            (s) =>
              s.values.length === d.dates.length && s.values.some((v) => v > 0)
          ),
        "Use distinct names and a magnitude at every date. Omit empty ribbons."
      )
      .describe("Dates and parallel named series of magnitudes."),
  }),
  candlestick: z.strictObject({
    ...common,
    data: z
      .array(candle)
      .min(2)
      .max(366)
      .refine(
        (d) => inOrder(d.map((row) => row.date)),
        "Use distinct ascending dates."
      )
      .describe("One open, high, low and close per date."),
    formatPrice: format,
    unit: name.optional().describe("Unit of the price."),
  }),
  facets,
};
