import { z } from "zod";

import { amount, date, distinct, format, frame, name, value } from "./fields";

const dates = z
  .array(date)
  .min(2)
  .max(240)
  .refine(
    (a) => a.every((v, i) => i === 0 || v > a[i - 1]),
    "Dates must be strictly increasing."
  )
  .describe("Dates in chronological order.");

const point = z.strictObject({ date, value });

const series = z.strictObject({
  data: z
    .array(point)
    .min(2)
    .max(240)
    .refine(
      (a) => a.every((p, i) => i === 0 || p.date > a[i - 1].date),
      "Dates must be strictly increasing."
    )
    .describe("Dated observations in order."),
  name,
});

const datedValues = z.strictObject({
  name,
  values: z.array(value).min(2).max(240).describe("Values in date order."),
});

const nonnegativeSeries = z.strictObject({
  name,
  values: z
    .array(amount)
    .min(2)
    .max(240)
    .describe("Nonnegative values in date order."),
});

const rows = z
  .array(z.strictObject({ name, value: amount }))
  .min(1)
  .max(30)
  .refine((a) => distinct(a.map((r) => r.name)), "Names must be unique.")
  .describe("Named quantities.");

const common = { ...frame, format };

export const boardSchemas = {
  dumbbell: z.strictObject({
    ...common,
    ends: z
      .tuple([name, name])
      .describe("Names of the first and second measurements."),
    rows: z
      .array(
        z.strictObject({
          after: value.describe("Second value."),
          before: value.describe("First value."),
          name,
        })
      )
      .min(1)
      .max(30)
      .refine((a) => distinct(a.map((r) => r.name)), "Names must be unique.")
      .describe("Paired observations."),
    unit: name.optional().describe("Unit shown above the scale."),
  }),
  "h-bars": z.strictObject({ ...common, rows }),
  heatmap: z
    .strictObject({
      ...common,
      rows: z
        .array(
          z.strictObject({
            name,
            values: z
              .array(value)
              .length(24)
              .describe("Hourly values from 00:00 to 23:00."),
          })
        )
        .min(1)
        .max(30)
        .refine((a) => distinct(a.map((r) => r.name)), "Names must be unique.")
        .describe("Named rows of hourly values."),
      threshold: value.describe("Value at which the densest screen begins."),
    })
    .refine(
      (p) => p.threshold > Math.min(...p.rows.flatMap((r) => r.values)),
      "Threshold must exceed the minimum value."
    ),
  "monthly-bars": z
    .strictObject({
      ...common,
      dates: dates.describe("Consecutive first days of months."),
      diverging: z
        .boolean()
        .optional()
        .describe("Show signed values around zero; requires one series."),
      plan: amount
        .optional()
        .describe(
          "Target value, with excess engraved; requires one nonnegative series."
        ),
      series: z
        .array(datedValues)
        .min(1)
        .max(4)
        .describe("Bar series in stack order."),
    })
    .refine(
      (p) =>
        p.dates.every(
          (d, i) =>
            d.endsWith("-01") &&
            (i === 0 ||
              Number(d.slice(0, 4)) * 12 +
                Number(d.slice(5, 7)) -
                (Number(p.dates[i - 1].slice(0, 4)) * 12 +
                  Number(p.dates[i - 1].slice(5, 7))) ===
                1)
        ),
      "Dates must be consecutive months."
    )
    .refine(
      (p) => p.series.every((s) => s.values.length === p.dates.length),
      "Each series needs one value per month."
    )
    .refine(
      (p) =>
        p.diverging === true
          ? p.series.length === 1 && p.plan === undefined
          : p.series.every((s) => s.values.every((v) => v >= 0)),
      "Signed values require one diverging series; a plan requires nonnegative values."
    )
    .refine(
      (p) => p.plan === undefined || p.series.length === 1,
      "A plan requires one series."
    ),
  sankey: z
    .strictObject({
      ...frame,
      links: z
        .array(
          z.strictObject({
            source: name.describe("Source node identifier."),
            target: name.describe("Target node identifier."),
            value: value.positive().describe("Positive flow quantity."),
          })
        )
        .min(1)
        .max(80)
        .describe("Directed flows between stages."),
      nodes: z
        .array(
          z.strictObject({
            alert: z
              .boolean()
              .optional()
              .describe("Highlight this node as a loss or alert."),
            id: name.describe("Unique node identifier."),
            label: name.describe("Node label."),
            stage: z.number().int().min(0).describe("Zero-based stage index."),
          })
        )
        .min(2)
        .max(40)
        .describe("Nodes in the flow."),
      stages: z.array(name).min(2).max(8).describe("Stage names in order."),
    })
    .refine(
      (p) =>
        distinct(p.nodes.map((n) => n.id)) &&
        p.nodes.every(
          (n) =>
            n.stage < p.stages.length &&
            p.links.some((l) => l.source === n.id || l.target === n.id)
        ) &&
        p.links.every((l) => {
          const a = p.nodes.find((n) => n.id === l.source);
          const b = p.nodes.find((n) => n.id === l.target);

          return a !== undefined && b !== undefined && a.stage < b.stage;
        }) &&
        distinct(p.links.map((l) => `${l.source}\u0000${l.target}`)) &&
        p.nodes.every((n) => {
          const incoming = p.links.filter((l) => l.target === n.id);

          const parentStages = incoming.map(
            (l) => p.nodes.find((node) => node.id === l.source)?.stage ?? -1
          );

          return (
            n.stage ===
            (incoming.length === 0 ? 0 : Math.max(...parentStages) + 1)
          );
        }) &&
        p.stages.every((_, stage) => p.nodes.some((n) => n.stage === stage)) &&
        (() => {
          const reached = new Set([p.nodes[0]?.id]);

          for (const _node of p.nodes) {
            for (const link of p.links) {
              if (reached.has(link.source)) {
                reached.add(link.target);
              }

              if (reached.has(link.target)) {
                reached.add(link.source);
              }
            }
          }

          return p.nodes.every((n) => reached.has(n.id));
        })(),
      "Nodes must be unique, connected, and linked forward between valid stages."
    ),
  scatter: z.strictObject({
    ...common,
    groups: z
      .strictObject({
        filled: name.describe("Name of the filled group."),
        hollow: name.describe("Name of the hollow group."),
      })
      .describe("Names of the two groups."),
    limit: value
      .optional()
      .describe("Upper reference threshold for the vertical measure."),
    limitLabel: name.optional().describe("Label for the threshold."),
    points: z
      .array(
        z.strictObject({
          group: z
            .enum(["filled", "hollow"])
            .describe("Group represented by filled or hollow marks."),
          name: name.optional().describe("Optional point label."),
          x: value.describe("Horizontal value."),
          y: value.describe("Vertical value."),
        })
      )
      .min(1)
      .max(300)
      .describe("Observations."),
    xFormat: format.describe("Format for horizontal values."),
    xTitle: name.describe("Horizontal measure and unit."),
    yFormat: format.describe("Format for vertical values."),
    yTitle: name.describe("Vertical measure and unit."),
  }),
  "spark-grid": z
    .strictObject({
      ...common,
      cells: z
        .array(
          z.strictObject({
            area: z.boolean().optional().describe("Shade under a line."),
            data: z
              .array(point)
              .min(2)
              .max(120)
              .describe("Dated observations."),
            format: format.describe("Format for this cell's values."),
            kind: z
              .enum(["line", "step", "bars", "diverging", "plan"])
              .describe("Drawing for this series."),
            plan: amount.optional().describe("Target for a plan bar chart."),
            threshold: z
              .strictObject({
                alert: z
                  .enum(["above", "below"])
                  .describe("Side that is a breach."),
                label: name.optional().describe("Threshold label."),
                value,
              })
              .optional()
              .describe("Alert threshold for a line."),
            title: name.describe("Cell heading."),
            zero: z
              .boolean()
              .optional()
              .describe("Show a zero line in a line chart."),
          })
        )
        .min(1)
        .max(12)
        .describe("Small multiples."),
    })
    .refine(
      (p) =>
        p.cells.every(
          (c) =>
            c.data.every(
              (d, i) =>
                (i === 0 || d.date > c.data[i - 1].date) &&
                (c.kind === "diverging" ||
                  c.kind === "line" ||
                  c.kind === "step" ||
                  d.value >= 0)
            ) &&
            (c.kind === "line" ||
              c.kind === "step" ||
              (c.threshold === undefined &&
                c.zero === undefined &&
                c.area === undefined)) &&
            (c.kind !== "plan" || c.plan !== undefined) &&
            (c.kind === "plan" || c.plan === undefined) &&
            (c.kind === "line" ||
              c.kind === "step" ||
              c.data.every(
                (d, i) =>
                  d.date.endsWith("-01") &&
                  (i === 0 ||
                    Number(d.date.slice(0, 4)) * 12 +
                      Number(d.date.slice(5, 7)) -
                      (Number(c.data[i - 1].date.slice(0, 4)) * 12 +
                        Number(c.data[i - 1].date.slice(5, 7))) ===
                      1)
              ))
        ),
      "Use ordered dates, consecutive months for bars, and a target for plan bars."
    ),
  "stacked-area": z
    .strictObject({
      ...common,
      dates,
      layers: z
        .array(nonnegativeSeries)
        .min(1)
        .max(5)
        .describe("Layers from bottom to top."),
    })
    .refine(
      (p) => p.layers.every((s) => s.values.length === p.dates.length),
      "Each layer needs one value per date."
    ),
  "station-strip": z.strictObject({
    ...common,
    medianTitle: name.optional().describe("Heading for group medians."),
    stations: z
      .array(
        z.strictObject({
          group: name.describe("Group name."),
          name,
          value: amount,
        })
      )
      .min(1)
      .max(300)
      .refine((a) => distinct(a.map((r) => r.name)), "Names must be unique.")
      .describe("Named observations grouped into rows."),
  }),
  "time-lines": z
    .strictObject({
      ...common,
      axisSide: z
        .enum(["left", "right"])
        .optional()
        .describe("Side of the vertical scale."),
      bands: z
        .array(
          z.strictObject({
            from: date.describe("Start date."),
            label: name,
            to: date.describe("End date."),
          })
        )
        .max(12)
        .optional()
        .describe("Named periods to shade."),
      endLabels: z
        .strictObject({
          named: z
            .number()
            .int()
            .min(1)
            .max(12)
            .optional()
            .describe("Number of series to name at their ends."),
          others: name.describe("Plural noun for the remaining series."),
        })
        .optional()
        .describe("Label series at the end of their lines."),
      fill: z
        .enum(["area", "band", "gap"])
        .optional()
        .describe("Shade beneath the first line or between the first two."),
      future: z
        .enum(["dotted", "none"])
        .optional()
        .describe("Treatment of the line beyond the cursor."),
      readout: z
        .enum(["legend", "value", "figure", "tags", "pooled", "none"])
        .optional()
        .describe("How values are shown while inspecting the chart."),
      series: z
        .array(series)
        .min(1)
        .max(12)
        .describe("Dated series, first is the primary line."),
      step: z.boolean().optional().describe("Draw changes as steps."),
      texture: z
        .enum(["hatch", "stipple", "rules", "screen"])
        .optional()
        .describe("Engraving for shaded areas."),
      threshold: z
        .strictObject({
          alert: z
            .enum(["above", "below"])
            .describe("Side of the threshold that is a breach."),
          label: name.optional().describe("Threshold label."),
          value,
        })
        .optional()
        .describe("A threshold and its alert direction."),
      zero: z.boolean().optional().describe("Show a zero reference line."),
    })
    .refine(
      (p) => (p.fill !== "band" && p.fill !== "gap") || p.series.length >= 2,
      "Band and gap require two series."
    )
    .refine(
      (p) =>
        p.series.every(
          (s) =>
            s.data.length === p.series[0].data.length &&
            s.data.every((d, i) => d.date === p.series[0].data[i].date)
        ),
      "Series must share the same dates."
    )
    .refine(
      (p) => distinct(p.series.map((s) => s.name)),
      "Series names must be unique."
    )
    .refine(
      (p) =>
        (p.endLabels === undefined ||
          (p.axisSide !== "right" && p.readout !== "legend")) &&
        (p.axisSide !== "right" || p.series.length === 1),
      "End labels require a left axis and no legend; a right axis requires one series."
    )
    .refine(
      (p) => p.bands?.every((b) => b.from < b.to) ?? true,
      "Band start must precede its end."
    ),
};
