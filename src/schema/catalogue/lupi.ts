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
  value,
} from "./fields";

const list = <T extends z.ZodType>(item: T, max = 100) =>
  z.array(item).min(1).max(max);

const text = name.optional();
const count = z.number().int().nonnegative().max(500);
const year = z.number().min(1).max(9999);

const span = z
  .tuple([value, value])
  .describe("Lower and upper bounds in the stated unit.");

const data = <T extends z.ZodType>(item: T, max = 100) =>
  list(item, max).describe("Observations to draw.");

const namedValues = z.strictObject({ label, value: amount });

const namedCounts = z.strictObject({
  label,
  value: count.describe("Whole number of items."),
});

const matrix = z
  .strictObject({
    cols: list(name, 30).describe("Column names in order."),
    rows: list(name, 20).describe("Row names in order."),
    values: list(list(amount, 30), 20).describe(
      "Values indexed by row and column."
    ),
  })
  .refine(
    (d) =>
      distinct(d.rows) &&
      distinct(d.cols) &&
      d.values.length === d.rows.length &&
      d.values.every((r) => r.length === d.cols.length),
    "Rows, columns and values must align and names must be unique."
  );

const normal = z
  .number()
  .min(0)
  .max(1)
  .describe("Position from zero at the left pole to one at the right.");

const glyphKey = z.boolean().optional().describe("Show the illustrated key.");
const noun = text.describe("Unit or noun shown beside values.");
const highlight = text.describe("Name to draw in ink.");

export const lupiSchemas = {
  "arc-matrix": z.strictObject({
    ...frame,
    data: matrix.describe("Rectangular matrix of nonnegative readings."),
    format,
    glyphKey,
    noun,
    top: z
      .number()
      .int()
      .min(0)
      .max(10)
      .optional()
      .describe("Number of largest cells to label."),
  }),
  "ballot-tally": z
    .strictObject({
      ...frame,
      data: data(namedCounts, 15),
      format,
      noun,
      total: z
        .number()
        .int()
        .min(2)
        .max(500)
        .describe("Total respondents in the sample."),
    })
    .refine(
      (d) =>
        distinct(d.data.map((x) => x.label)) &&
        d.data.every((x) => x.value <= d.total),
      "Unique option counts must not exceed the total."
    ),
  "barcode-lollipop": z
    .strictObject({
      ...frame,
      data: data(
        z.strictObject({
          date,
          low: value.optional().describe("Lower reading in the same unit."),
          value,
        }),
        366
      ),
      ends: pair.optional().describe("Names of the upper and lower readings."),
      format,
      glyphKey,
      top: z
        .number()
        .int()
        .min(0)
        .max(10)
        .optional()
        .describe("Number of high readings to label."),
      unit: text.describe("Suffix for readings."),
    })
    .refine(
      (d) =>
        d.data.every(
          (x, i) =>
            (x.low ?? 0) <= x.value && (i === 0 || d.data[i - 1].date < x.date)
        ),
      "Dates must increase and lows must not exceed highs."
    ),
  "brand-spectrum": z
    .strictObject({
      ...frame,
      competitors: list(name, 10).describe("Peer names in position order."),
      data: data(
        z.strictObject({
          label: text.describe("Name of the measure."),
          left: name.describe("Left pole."),
          others: z
            .array(normal)
            .min(1)
            .max(10)
            .describe("Peer positions in competitor order."),
          range: pair
            .optional()
            .describe("Labels for the two ends of the scale."),
          right: name.describe("Right pole."),
          us: normal,
        }),
        12
      ),
      gapLabel: text.describe("Name of the gap in the key."),
      us: text.describe("Name of the highlighted subject."),
    })
    .refine(
      (d) =>
        distinct(d.competitors) &&
        d.data.every((x) => x.others.length === d.competitors.length),
      "Peer positions must match the competitor names."
    ),
  "bubble-almanac": z
    .strictObject({
      ...frame,
      coreName: text.describe("Name of the inner measure."),
      coreUnit: text.describe("Unit of the inner measure."),
      data: data(
        z.strictObject({
          category: name.describe("Category name."),
          core: amount.describe("Inner measure, in its own unit."),
          flag: z
            .boolean()
            .optional()
            .describe("Whether this cell has the flagged condition."),
          value: amount.describe("Outer bubble measure."),
          year: year.int().describe("Calendar year."),
        }),
        200
      ),
      flagLabel: text.describe("Meaning of the flagged ring."),
      format,
      glyphKey,
      noun,
    })
    .refine(
      (d) => distinct(d.data.map((x) => JSON.stringify([x.category, x.year]))),
      "Each category and year must be unique."
    ),
  "calendar-heat": z
    .strictObject({
      ...frame,
      data: data(z.strictObject({ date, value: amount }), 366),
      unit: text.describe("Plural noun for the readings."),
    })
    .refine(
      (d) =>
        d.data.every(
          (x, i) =>
            x.date.slice(0, 4) === d.data[0].date.slice(0, 4) &&
            (i === 0 ||
              Date.parse(x.date) - Date.parse(d.data[i - 1].date) ===
                86_400_000)
        ),
      "Days must be consecutive and in one calendar year."
    ),
  "cluster-field": z
    .strictObject({
      ...frame,
      data: z
        .strictObject({
          clusters: data(
            z.strictObject({
              at: span.optional().describe("Hub coordinates in layout units."),
              id: name.describe("Unique cluster identifier."),
              label,
              members: data(amount, 100).describe("Nonnegative member sizes."),
            }),
            15
          ),
          links: z.array(pair).max(50).describe("Pairs of linked cluster IDs."),
        })
        .describe("Clusters and links."),
      noun,
      nouns: text.describe("Plural name for members."),
      sizeNoun: text.describe("Unit of member size."),
    })
    .refine((d) => {
      const ids = d.data.clusters.map((x) => x.id);
      const idSet = new Set(ids);

      return (
        distinct(ids) &&
        d.data.clusters.some((x) => x.members.some((v) => v > 0)) &&
        d.data.links.every(([a, b]) => a !== b && idSet.has(a) && idSet.has(b))
      );
    }, "Cluster IDs must be unique, links valid, and at least one size positive."),
  "dot-cascade": z
    .strictObject({
      ...frame,
      data: data(z.strictObject({ label, value: positive }), 30),
      format,
      noun,
      sort: z.boolean().optional().describe("Sort columns by value."),
      unit: positive.optional().describe("Value represented by one tick."),
    })
    .refine(
      (d) =>
        distinct(d.data.map((x) => x.label)) &&
        (d.unit === undefined ||
          d.data.every((x) => x.value / (d.unit ?? 1) <= 500)),
      "Unique labels and at most 500 ticks per column are required."
    ),
  "dotty-matrix": z
    .strictObject({
      ...frame,
      cellLabels: list(name, 100).describe(
        "Names of the cells in row-major order."
      ),
      data: data(
        z.strictObject({
          label,
          values: data(amount, 100).describe(
            "Row-major values for a square grid."
          ),
        }),
        8
      ),
      format,
      glyphKey,
      noun,
    })
    .refine((d) => {
      const n = d.cellLabels.length;

      return (
        Number.isInteger(Math.sqrt(n)) &&
        distinct(d.data.map((x) => x.label)) &&
        d.data.every((x) => x.values.length === n)
      );
    }, "Each group must have the same square grid and unique label."),
  "hourglass-stream": z
    .strictObject({
      ...frame,
      data: data(namedValues, 12),
      format,
      shareLabel: text.describe("Label for retention from the previous stage."),
    })
    .refine(
      (d) =>
        d.data.length >= 2 &&
        distinct(d.data.map((x) => x.label)) &&
        d.data.every((x, i) =>
          i === 0
            ? x.value > 0
            : d.data[i - 1].value > 0 && x.value <= d.data[i - 1].value
        ),
      "Stages must be unique and nonincreasing with positive predecessors."
    ),
  "hundred-field": z
    .strictObject({
      ...frame,
      data: data(namedCounts, 20),
      highlight,
      unit: text.describe("Plural noun for one seed."),
    })
    .refine(
      (d) =>
        distinct(d.data.map((x) => x.label)) &&
        d.data.reduce((s, x) => s + x.value, 0) > 0 &&
        d.data.reduce((s, x) => s + x.value, 0) <= 500,
      "Unique groups must total between 1 and 500."
    ),
  "launch-fan": z
    .strictObject({
      ...frame,
      data: data(
        z.strictObject({
          launch: z
            .number()
            .int()
            .min(1)
            .max(240)
            .describe("One-based arrival period."),
          name,
          size: amount.describe("Peak reading."),
          weekly: z
            .array(amount)
            .max(240)
            .optional()
            .describe("Readings from arrival, one per period."),
        }),
        30
      ),
      format,
      highlight,
      periods: z
        .number()
        .int()
        .min(2)
        .max(240)
        .optional()
        .describe("Last period on the fan."),
      startWord: text.describe("Word used for the arrival in tooltips."),
      unit: z
        .enum(["week", "month"])
        .optional()
        .describe("Unit of the arrival and reading periods."),
    })
    .refine(
      (d) =>
        distinct(d.data.map((x) => x.name)) &&
        d.data.every(
          (x) =>
            d.periods === undefined ||
            x.launch + Math.max(1, x.weekly?.length ?? 0) - 1 <= d.periods
        ),
      "Names must be unique and readings fit the period range."
    ),
  "matrix-heat": z
    .strictObject({
      ...frame,
      axes: pair.optional().describe("Names of the row and column axes."),
      data: z
        .strictObject({
          cols: list(name, 20)
            .optional()
            .describe("Column names; defaults to rows."),
          rows: list(name, 20).describe("Row names."),
          values: list(list(amount.nullable(), 20), 20).describe(
            "Values by row and column; null means missing."
          ),
        })
        .describe("Rectangular matrix."),
      format,
      join: text.describe("Word joining row and column names."),
      thresholds: z
        .tuple([value, value, value, value])
        .optional()
        .describe("Four increasing shade thresholds."),
      unit: text.describe("Suffix for values."),
    })
    .refine((d) => {
      const c = d.data.cols ?? d.data.rows;

      return (
        distinct(d.data.rows) &&
        distinct(c) &&
        d.data.values.length === d.data.rows.length &&
        d.data.values.every((r) => r.length === c.length) &&
        (d.thresholds === undefined ||
          d.thresholds.every((v, i, a) => i === 0 || a[i - 1] < v))
      );
    }, "Matrix dimensions and ordered thresholds must be valid."),
  "parallel-coordinates": z
    .strictObject({
      ...frame,
      data: z
        .strictObject({
          axes: z
            .array(
              z.strictObject({
                domain: span.describe("Axis bounds in the axis unit."),
                key: name.describe("Unique key in each row's values."),
                label,
                unit: text.describe("Axis unit suffix."),
              })
            )
            .min(3)
            .max(6)
            .describe("Ordered axes."),
          rows: data(
            z.strictObject({
              name,
              values: z
                .record(z.string(), value)
                .describe("One reading per axis key."),
            }),
            50
          ),
        })
        .describe("Axes and named observations."),
      format,
      highlight,
      nouns: text.describe("Plural noun for observations."),
    })
    .refine((d) => {
      const keys = d.data.axes.map((a) => a.key);

      return (
        distinct(keys) &&
        distinct(d.data.rows.map((x) => x.name)) &&
        d.data.axes.every((a) => a.domain[0] < a.domain[1]) &&
        d.data.rows.every(
          (r) =>
            Object.keys(r.values).length === keys.length &&
            d.data.axes.every(
              (a) =>
                r.values[a.key] !== undefined &&
                r.values[a.key] >= a.domain[0] &&
                r.values[a.key] <= a.domain[1]
            )
        )
      );
    }, "Unique axis keys and rows must have exactly one in-range value per axis."),
  "radial-convergence": z
    .strictObject({
      ...frame,
      data: data(
        z.strictObject({
          id: name.describe("Unique item identifier."),
          theme: name.describe("Group containing this item."),
        }),
        150
      ),
      noun,
      nouns: text.describe("Plural name for the items."),
    })
    .refine(
      (d) => distinct(d.data.map((x) => x.id)),
      "Item IDs must be unique."
    ),
  "radial-patchwork": z
    .strictObject({
      ...frame,
      data: data(
        z.strictObject({
          flagged: z
            .boolean()
            .optional()
            .describe("Whether to crosshatch the event."),
          hour: z.number().min(0).lt(24).describe("Start hour since midnight."),
          id: name.describe("Unique event identifier."),
          label,
          minutes: positive.max(1440).describe("Duration in minutes."),
          size: amount.describe("Event size in the stated unit."),
        }),
        100
      ),
      noun,
      nouns: text.describe("Plural event name."),
      outlined: text.describe("Meaning of the crosshatch."),
      zone: text.describe("Time zone for the clock."),
    })
    .refine(
      (d) => distinct(d.data.map((x) => x.id)),
      "Event IDs must be unique."
    ),
  ridgeline: z
    .strictObject({
      ...frame,
      bandwidth: positive
        .optional()
        .describe("Smoothing bandwidth in data units."),
      data: data(
        z.strictObject({
          label,
          values: data(value, 1000).describe("Raw samples in a common unit."),
        }),
        8
      ),
      domain: span.optional().describe("Lower and upper axis bounds."),
      format,
      highlight,
      overlap: positive
        .max(4)
        .optional()
        .describe("Ridge height in row spacings."),
      ticks: z
        .number()
        .int()
        .min(2)
        .max(12)
        .optional()
        .describe("Number of axis intervals."),
    })
    .refine((d) => {
      const vals = d.data.flatMap((x) => x.values);
      const { domain } = d;

      return (
        d.data.length >= 2 &&
        distinct(d.data.map((x) => x.label)) &&
        Math.min(...vals) < Math.max(...vals) &&
        (domain === undefined ||
          (domain[0] < domain[1] &&
            vals.every((v) => v >= domain[0] && v <= domain[1])))
      );
    }, "Use distinct groups, varying samples and a domain covering all values."),
  "trend-lineage": z
    .strictObject({
      ...frame,
      data: data(
        z.strictObject({
          dormant: z
            .array(span)
            .max(20)
            .optional()
            .describe("Start and end years of inactive spans."),
          name,
          retired: year
            .optional()
            .describe("Year retired, if no longer current."),
          reworked: z.array(year).max(30).optional().describe("Years changed."),
          shipped: year.describe("Year first introduced."),
        }),
        30
      ),
      highlight,
      years: z
        .tuple([year, year])
        .optional()
        .describe("First and last year on the axis."),
    })
    .refine(
      (d) =>
        distinct(d.data.map((x) => x.name)) &&
        (d.years === undefined ||
          (d.years[0] < d.years[1] && d.years[1] - d.years[0] <= 500)) &&
        d.data.every((x) => {
          const end = x.retired ?? d.years?.[1] ?? 9999;

          const events = [
            x.shipped,
            ...(x.reworked ?? []),
            ...(x.dormant ?? []).flat(),
            ...(x.retired === undefined ? [] : [x.retired]),
          ];

          return (
            end >= x.shipped &&
            events.every(
              (y) =>
                y >= x.shipped &&
                y <= end &&
                (d.years === undefined || (y >= d.years[0] && y <= d.years[1]))
            ) &&
            (x.dormant ?? []).every(([a, b]) => a < b)
          );
        }),
      "Events and spans must fit the lifetime and axis."
    ),
  "type-colonnade": z
    .strictObject({
      ...frame,
      data: data(
        z.strictObject({ name, owner: name.describe("Owner of this item.") }),
        150
      ),
      highlight,
      ownerNoun: text.describe("Plural owner noun."),
      relation: text.describe("Words joining item to owner."),
      unit: text.describe("Plural item noun."),
    })
    .refine(
      (d) =>
        distinct(d.data.map((x) => x.name)) &&
        (d.highlight === undefined ||
          d.data.some((x) => x.owner === d.highlight)),
      "Item names must be unique and highlighted owner must exist."
    ),
};
