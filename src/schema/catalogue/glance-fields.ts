import { z } from "zod";

import { amount, date, distinct, label, name, positive, value } from "./fields";

export const names = (min: number, max: number) =>
  z.array(name).min(min).max(max).refine(distinct, "Names must be distinct.");

export const index = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("Index of the item to highlight.");

export const chosen = name
  .optional()
  .describe("Name of the item to highlight.");

export const text = name.optional();
const measure = z.strictObject({ label, value: amount });

export const parts = (min = 2, max = 8) =>
  z
    .array(measure)
    .min(min)
    .max(max)
    .refine(
      (d) => distinct(d.map((x) => x.label)) && d.some((x) => x.value > 0),
      "Use distinct labels and at least one positive value."
    )
    .describe("Ordered categories and their quantities.");

export const positiveParts = parts().refine(
  (d) =>
    d.every(
      (x) =>
        x.value > 0 &&
        x.value / d.reduce((s, item) => s + item.value, 0) >= 0.01
    ),
  "Each part must occupy at least one cell."
);

const row = z.strictObject({
  label,
  values: z
    .array(value)
    .min(2)
    .max(500)
    .describe("Measurements in display order."),
});

const node = z.strictObject({
  id: name.describe("Unique node identifier."),
  value: amount.describe("Node size."),
});

const link = z.strictObject({
  source: name.describe("Source node identifier."),
  target: name.describe("Target node identifier."),
  value: positive.describe("Link weight."),
});

export const graphFields = {
  links: z
    .array(link)
    .min(2)
    .max(100)
    .describe("Observed links between nodes."),
  nodes: z.array(node).min(3).max(20).describe("Nodes in the network."),
};

export const validGraph = (g: {
  nodes: { id: string; value: number }[];
  links: { source: string; target: string }[];
  selected?: string;
  highlight?: string;
}) => {
  const ids = g.nodes.map((n) => n.id);
  const idSet = new Set(ids);

  const pairs = g.links.map((l) =>
    JSON.stringify([l.source, l.target].toSorted())
  );

  if (
    !distinct(ids) ||
    !distinct(pairs) ||
    !g.nodes.some((n) => n.value > 0) ||
    g.links.some(
      (l) =>
        l.source === l.target || !idSet.has(l.source) || !idSet.has(l.target)
    ) ||
    (g.selected !== undefined && !idSet.has(g.selected)) ||
    (g.highlight !== undefined && !idSet.has(g.highlight))
  ) {
    return false;
  }

  const reached = new Set([ids[0]]);

  for (const _ of ids) {
    for (const l of g.links) {
      if (reached.has(l.source) || reached.has(l.target)) {
        reached.add(l.source);
        reached.add(l.target);
      }
    }
  }

  return reached.size === ids.length;
};

const leaf = z.strictObject({ name: name.describe("Node name.") });

const branch3 = z.strictObject({
  children: z.array(leaf).min(1).max(16).optional().describe("Child nodes."),
  name: name.describe("Node name."),
});

const branch2 = z.strictObject({
  children: z.array(branch3).min(1).max(16).optional().describe("Child nodes."),
  name: name.describe("Node name."),
});

export const tree = z
  .strictObject({
    children: z.array(branch2).min(2).max(16).describe("Top-level branches."),
    name: name.describe("Root name."),
  })
  .refine((root) => {
    const all: string[] = [];
    let leaves = 0;

    const visit = (item: {
      name: string;
      children?: {
        name: string;
        children?: { name: string; children?: { name: string }[] }[];
      }[];
    }) => {
      all.push(item.name);

      if (item.children === undefined) {
        leaves += 1;
      } else {
        for (const child of item.children) {
          visit(child);
        }
      }
    };

    visit(root);

    return distinct(all) && all.length <= 40 && leaves >= 2 && leaves <= 16;
  }, "Use distinct names and 2 to 16 leaves, with at most 40 nodes.");

export const dated = z.strictObject({ date, value });

export const ordered = (d: { date: string }[]) =>
  d.every((x, i) => i === 0 || x.date > d[i - 1].date);

export const rows = z
  .array(row)
  .min(2)
  .max(8)
  .refine(
    (d) => distinct(d.map((x) => x.label)),
    "Group labels must be distinct."
  );

export const sameLength = (d: { values: number[] }[], n: number) =>
  d.every((r) => r.values.length === n);

const series = z.strictObject({
  label,
  values: z.array(amount).min(2).max(20).describe("One quantity per period."),
});

export const race = z
  .strictObject({
    periods: names(2, 20).describe("Periods in chronological order."),
    series: z
      .array(series)
      .min(2)
      .max(8)
      .describe("Series aligned to the periods."),
  })
  .refine(
    (d) =>
      distinct(d.series.map((s) => s.label)) &&
      sameLength(d.series, d.periods.length) &&
      d.series.some((s) => (s.values.at(-1) ?? 0) > 0),
    "Align distinct series to periods and include a positive final value."
  );

export const matrix = z
  .strictObject({
    columns: names(2, 12).describe("Column labels in order."),
    rows: names(2, 12).describe("Row labels in order."),
    values: z
      .array(z.array(amount).min(2).max(12))
      .min(2)
      .max(12)
      .describe("Values indexed by row, then column."),
  })
  .refine(
    (d) =>
      d.values.length === d.rows.length &&
      sameLength(
        d.values.map((values) => ({ values })),
        d.columns.length
      ) &&
      d.values.some((r) => r.some((v) => v > 0)),
    "Supply a complete matrix with a positive value."
  );

export const rankData = z
  .strictObject({
    outOf: z
      .number()
      .int()
      .positive()
      .max(10_000)
      .optional()
      .describe("Size of the ranked field; defaults to series count."),
    periods: names(2, 12).describe("Periods in order."),
    series: z
      .array(
        z.strictObject({
          label,
          ranks: z
            .array(z.number().int().positive())
            .min(2)
            .max(12)
            .describe("Ranks in period order; 1 is best."),
        })
      )
      .min(2)
      .max(12)
      .describe("Ranked series."),
  })
  .refine(
    (d) =>
      distinct(d.series.map((s) => s.label)) &&
      d.series.every(
        (s) =>
          s.ranks.length === d.periods.length &&
          s.ranks.every((r) => r <= (d.outOf ?? d.series.length))
      ),
    "Align ranks to periods and keep them within the field."
  );

export const sankey = z
  .strictObject({
    flows: z
      .array(
        z.strictObject({
          from: name.describe("Source label."),
          to: name.describe("Target label."),
          value: positive.describe("Flow quantity."),
        })
      )
      .min(2)
      .max(64)
      .describe("Positive observed flows."),
    sources: names(1, 8).describe("Source labels in order."),
    targets: names(2, 8).describe("Target labels in order."),
  })
  .refine((d) => {
    const sources = new Set(d.sources);
    const targets = new Set(d.targets);

    return (
      distinct(d.flows.map((f) => JSON.stringify([f.from, f.to]))) &&
      d.flows.every((f) => sources.has(f.from) && targets.has(f.to)) &&
      d.sources.every((s) => d.flows.some((f) => f.from === s)) &&
      d.targets.every((s) => d.flows.some((f) => f.to === s))
    );
  }, "Flows must use each declared endpoint and have unique pairs.");
