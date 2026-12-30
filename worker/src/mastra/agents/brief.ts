// Chartist can identify a question and point at columns. All numbers, period
// names, observation labels and units come from the caller.
import { selectChart } from "@howells/hairline/schema";
import { z } from "zod";

const name = z.string().regex(/\S/u);
const cell = z.union([z.number(), z.string(), z.null()]);

export const suggestionInput = z.strictObject({
  coverage: z
    .number()
    .gt(0)
    .lt(1)
    .optional()
    .describe("Published interval coverage as a fraction, if applicable."),
  perMark: z
    .number()
    .positive()
    .optional()
    .describe("For counts, how many units a rung represents. Defaults to one."),
  point: name
    .max(1000)
    .describe("The comparison or claim to check, in plain English."),
  rows: z
    .array(z.record(z.string(), cell))
    .min(1)
    .max(731)
    .refine(
      (rows) => JSON.stringify(rows).length <= 20_000,
      "Supply at most 20,000 characters of JSON rows."
    )
    .describe(
      "Source records, in order. Keep numbers numeric. For paired data, use period names as column headings."
    ),
  unit: name
    .max(120)
    .describe(
      "What the values measure, including scale. For relationships, the x unit."
    ),
  yUnit: name
    .max(120)
    .optional()
    .describe("Second measure for a relationship."),
});

const fields = z.strictObject({
  after: name.optional(),
  before: name.optional(),
  date: name.optional(),
  estimate: name.optional(),
  high: name.optional(),
  label: name.optional(),
  low: name.optional(),
  value: name.optional(),
  x: name.optional(),
  y: name.optional(),
});

export const mappingSchema = z.discriminatedUnion("question", [
  // Without the named subject a different crossing could pass the test.
  z.strictObject({
    fields: z.strictObject({ after: name, before: name, label: name }),
    question: z.literal("overtake"),
    subject: name,
  }),
  z.strictObject({
    fields,
    question: z.enum([
      "compare",
      "change",
      "trajectory",
      "volume",
      "relationship",
      "uncertainty",
    ]),
    subject: name.optional(),
  }),
  z.strictObject({ question: z.literal("none") }),
]);

export type Source = z.infer<typeof suggestionInput>;

export type Mapping = z.infer<typeof mappingSchema>;

const cellType = (value: z.infer<typeof cell>) => {
  if (value === null) {
    return "null";
  }

  return Number.isFinite(value) ? "number" : "string";
};

// Only the selector needs observations. Giving the model the headings and
// types keeps it from answering the question instead of mapping the columns.
export const describeColumns = ({ rows, ...brief }: Source) => ({
  ...brief,
  columns: Object.keys(rows[0]).flatMap((column) => {
    if (!rows.every((row) => Object.hasOwn(row, column))) {
      return [];
    }

    const types = new Set(rows.map((row) => cellType(row[column])));

    return [{ name: column, types: [...types] }];
  }),
});

export const fromColumns = (source: Source, mapping: Mapping) => {
  const { question } = mapping;

  if (question === "none") {
    return {
      reason:
        "Chartist could not match this question to the supplied columns. Use select-chart to specify the comparison.",
      result: "none" as const,
    };
  }

  const columns = Object.entries(mapping.fields);

  if (
    new Set(Object.values(mapping.fields)).size !== columns.length ||
    columns.some(([, key]) =>
      source.rows.some((row) => !Object.hasOwn(row, key))
    )
  ) {
    return {
      reason: "Use separate source columns present on every row.",
      result: "none" as const,
    };
  }

  const rows = source.rows.map((row) =>
    Object.fromEntries(columns.map(([role, key]) => [role, row[key]]))
  );

  const common = { question, rows, unit: source.unit };

  const brief =
    mapping.subject === undefined
      ? common
      : { ...common, subject: mapping.subject };

  if (question === "change" || question === "overtake") {
    return selectChart({
      ...brief,
      periods: [mapping.fields.before, mapping.fields.after],
    });
  }

  if (question === "relationship") {
    return selectChart({
      question,
      rows,
      subject: mapping.subject,
      xUnit: source.unit,
      yUnit: source.yUnit,
    });
  }

  if (question === "uncertainty") {
    return selectChart({ ...common, coverage: source.coverage });
  }

  if (question === "compare") {
    return selectChart({ ...brief, perMark: source.perMark ?? 1 });
  }

  return selectChart(brief);
};
