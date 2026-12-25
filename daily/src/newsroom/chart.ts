// From a query's rows to a chart payload. Each chart needs its rows in named
// columns; the options are words and settings only, never data.
import { charts, formatSchema } from "@howells/hairline/schema";
import { z } from "zod";

import type { Row } from "./datasets";

/** The charts an edition can use, and the columns each reads. */
export const COLUMNS = {
  "dumbbell-queue": ["label", "before", "after"],
  "hairline-area": ["date", "value"],
  "hairline-line": ["date", "value"],
  "plumb-scatter": ["label", "x", "y"],
  slope: ["name", "from", "to"],
  "tick-rows": ["label", "value"],
} as const;

export type EditionKind = keyof typeof COLUMNS;

export const EDITION_KINDS = [
  "tick-rows",
  "dumbbell-queue",
  "slope",
  "plumb-scatter",
  "hairline-line",
  "hairline-area",
] as const satisfies readonly EditionKind[];

/** TickRows has no schema of its own in the package yet; this is its payload. */
const MOST_ROWS = 12;

export const tickRowsSchema = z
  .strictObject({
    data: z
      .array(z.strictObject({ label: z.string(), value: z.number().min(0) }))
      .min(3)
      .max(MOST_ROWS),
    emphasis: z.string(),
    format: formatSchema,
    unit: z.number().positive(),
    unitNote: z.string(),
  })
  .refine(
    ({ data, emphasis }) => data.some(({ label }) => label === emphasis),
    { message: "emphasis names no row: it must equal a label" }
  );

/** When to use each chart, and how many rows it takes, for the desk's instructions. */
export const guideTo = (kind: EditionKind) =>
  kind === "tick-rows"
    ? {
        max: MOST_ROWS,
        whenToUse:
          "The usual choice: named things ranked by one number, each a row of ticks to count, with plenty of room for names.",
      }
    : {
        max: charts[kind].limits.categories?.max,
        whenToUse: charts[kind].whenToUse,
      };

export const optionsSchema = z.object({
  emphasis: z
    .string()
    .describe(
      "The one label (or date) the headline is about, exactly as the query returns it. Drawn in ink."
    ),
  format: z
    .enum(["integer", "decimal", "compact", "percent"])
    .describe("How values print. percent takes fractions: 0.12 prints 12%."),
  labels: z
    .tuple([z.string(), z.string()])
    .optional()
    .describe("dumbbell-queue and slope: names the two points, in order."),
  unit: z
    .number()
    .positive()
    .optional()
    .describe(
      "tick-rows and dumbbell-queue: how much one tick counts. Pick a round number giving 5 to 30 ticks on the largest."
    ),
  unitNote: z
    .string()
    // A chart leaves out a note wider than a phone.
    .max(56)
    .describe(
      'What the numbers are, under the chart. With ticks, say what one is: "One tick = 5 years".'
    ),
  yLabel: z
    .string()
    .optional()
    .describe(
      "plumb-scatter: what y measures; put what x measures in unitNote."
    ),
});

export type ChartOptions = z.infer<typeof optionsSchema>;

export const editionChartSchema = z.object({
  kind: z.enum(EDITION_KINDS),
  payload: z.json(),
});

type EditionChart = z.infer<typeof editionChartSchema>;

/** The longest name each chart has room for on a phone, in characters. */
const LONGEST_LABEL = {
  "dumbbell-queue": 16,
  "plumb-scatter": 16,
  slope: 16,
  "tick-rows": 26,
};

const MAX_TICKS = { "dumbbell-queue": 20, "tick-rows": 30 };

const labelProblem = (kind: EditionKind, rows: Row[]): string | undefined => {
  if (kind === "hairline-area" || kind === "hairline-line") {
    return undefined;
  }

  const [column] = COLUMNS[kind];
  const labels = rows.map((row) => String(row[column]));
  const longest = Math.max(...labels.map((label) => label.length));

  if (new Set(labels).size < labels.length) {
    return "Two rows share a label. Every label must be different.";
  }

  if (longest > LONGEST_LABEL[kind]) {
    return `Labels in ${kind} must be ${LONGEST_LABEL[kind]} characters or fewer; the longest is ${longest}. Shorten them in the SQL with CASE.`;
  }

  return undefined;
};

const tickProblem = (
  kind: EditionKind,
  rows: Row[],
  unit: number | undefined
): string | undefined => {
  if (kind !== "tick-rows" && kind !== "dumbbell-queue") {
    return undefined;
  }

  if (unit === undefined) {
    return `${kind} needs options.unit, what one tick counts.`;
  }

  const spans = rows.map((row) =>
    kind === "tick-rows"
      ? Number(row.value ?? 0)
      : Math.abs(Number(row.after ?? 0) - Number(row.before ?? 0))
  );

  const ticks = Math.max(...spans) / unit;

  if (ticks > MAX_TICKS[kind] || ticks < 3) {
    return `options.unit gives ${Math.round(ticks)} ticks on the largest; aim for 5 to ${MAX_TICKS[kind]}.`;
  }

  return undefined;
};

type Draft = (data: Row[], options: ChartOptions) => object;

const DRAFTS: Record<EditionKind, Draft> = {
  "dumbbell-queue": (data, { emphasis, format, labels, unit, unitNote }) => ({
    alert: "none",
    data,
    emphasis,
    format,
    labels,
    unit,
    unitNote,
  }),
  "hairline-area": (data, { emphasis, format, unitNote }) => ({
    data,
    emphasis,
    format,
    unitNote,
  }),
  "hairline-line": (data, { emphasis, format, unitNote }) => ({
    data,
    format,
    hero: [emphasis],
    unitNote,
  }),
  "plumb-scatter": (data, { emphasis, format, unitNote, yLabel }) => ({
    data,
    format,
    hero: [emphasis],
    unitNote,
    yLabel,
  }),
  slope: (rows, { emphasis, format, labels, unitNote }) => ({
    alert: "none",
    emphasis,
    format,
    labels,
    rows,
    unitNote,
  }),
  "tick-rows": (data, { emphasis, format, unit, unitNote }) => ({
    data,
    emphasis,
    format,
    unit,
    unitNote,
  }),
};

const schemaProblems = (kind: EditionKind, payload: z.core.util.JSONType) => {
  if (kind === "tick-rows") {
    return (
      tickRowsSchema
        .safeParse(payload)
        .error?.issues.map(
          ({ message, path }) => `/${path.join("/")} ${message}`
        ) ?? []
    );
  }

  const checked = charts[kind].validate(payload);

  return checked.ok
    ? []
    : checked.issues.map(({ message, pointer }) => `${pointer} ${message}`);
};

/** The chart, checked against its schema and against a phone's width, or what to fix. */
export const composeChart = (
  kind: EditionKind,
  rows: Row[],
  options: ChartOptions
): { chart: EditionChart; ok: true } | { ok: false; problems: string[] } => {
  const missing = COLUMNS[kind].filter(
    (column) => !(column in (rows[0] ?? {}))
  );

  if (missing.length > 0) {
    return {
      ok: false,
      problems: [
        `${kind} reads the columns ${COLUMNS[kind].join(", ")}; the query has no ${missing.join(", ")}.`,
      ],
    };
  }

  const data = rows.map((row) =>
    Object.fromEntries(
      COLUMNS[kind].map((column) => [column, row[column] ?? null])
    )
  );

  const payload = z.json().parse(
    // oxlint-disable-next-line unicorn/prefer-structured-clone, react-doctor/no-json-parse-stringify-clone -- drops the options left undefined, which JSON has no word for
    JSON.parse(JSON.stringify(DRAFTS[kind](data, options)))
  );

  const problems = [
    ...schemaProblems(kind, payload),
    labelProblem(kind, rows),
    tickProblem(kind, rows, options.unit),
  ].filter((problem) => problem !== undefined);

  return problems.length === 0
    ? { chart: { kind, payload }, ok: true }
    : { ok: false, problems };
};
