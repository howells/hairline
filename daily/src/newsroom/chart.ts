// The desk names a drawing and SQL supplies its observations. The seven
// registered charts keep their own selector and published payload schemas.
import { z } from "zod";

import { WEEKLY_SPAN } from "../../../src/charts/basics/area-shapes";
import { drawings, isDrawing } from "../../../src/edition";
import { descriptor, onPaper, sheetSchema } from "../../../src/edition/payload";
import type { ChartOptions } from "../../../src/edition/payload";
import type { DrawingOption } from "../../../src/edition/recipe";
import { checkOptions, InvalidDrawingError } from "../../../src/edition/recipe";
import {
  charts,
  formatSchema,
  resolveFormat,
  selectChart,
} from "../../../src/schema";
import type {
  ChartKind,
  ChartSelection,
  FormatDescriptor,
} from "../../../src/schema";
import { phone } from "../sizes";
import { isRegistered, registered } from "./catalog";
import type { Question, Registered } from "./catalog";
import type { Row } from "./datasets";
import { referenceMarks } from "./references";

const MOST_ROWS = 14;
const PAIR = ["label", "before", "after"];
const SERIES = ["date", "value"];

const fields: Record<Question, string[]> = {
  change: PAIR,
  compare: ["label", "value"],
  overtake: PAIR,
  relationship: ["label", "x", "y"],
  trajectory: SERIES,
  uncertainty: ["label", "estimate", "low", "high", "coverage"],
  volume: SERIES,
};

const kinds = [
  "tick-rows",
  "rung-bars",
  "dumbbell-queue",
  "slope",
  "plumb-scatter",
  "hairline-line",
  "hairline-area",
  "range-dots",
] as const;

export const editionChartSchema = z.union([
  z.strictObject({ kind: z.enum(kinds), payload: z.json() }),
  z.strictObject({
    kind: z.literal(Object.keys(drawings).filter(isDrawing)),
    payload: sheetSchema,
  }),
]);

type EditionChart = z.infer<typeof editionChartSchema>;

// A row of ticks needs three subjects. It is always an explicit choice.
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

type Decision =
  | { chart: EditionChart; ok: true }
  | { ok: false; problems: string[] };

const reject = (reason: string): Decision => ({
  ok: false,
  problems: [reason],
});

const choose = (question: Question, rows: Row[], options: ChartOptions) => {
  const { emphasis: subject, labels, unit, unitNote, yLabel } = options;
  const brief = { question, rows, subject, unit: unitNote };

  if (question === "compare") {
    return selectChart({ ...brief, perMark: unit });
  }

  if (question === "change" || question === "overtake") {
    return selectChart({ ...brief, periods: labels });
  }

  if (question === "relationship") {
    return selectChart({
      question,
      rows,
      subject,
      xUnit: unitNote,
      yUnit: yLabel,
    });
  }

  if (question === "uncertainty") {
    const coverage = rows[0]?.coverage;

    if (!rows.every((row) => row.coverage === coverage)) {
      return {
        reason: "Use one published coverage across the intervals.",
        result: "none" as const,
      };
    }

    return selectChart({
      coverage,
      question,
      rows: rows.map(({ estimate, high, label, low }) => ({
        estimate,
        high,
        label,
        low,
      })),
      unit: unitNote,
    });
  }

  return selectChart(brief);
};

const markProblem = (
  question: Question,
  rows: Row[],
  unit: number | undefined
): string | null => {
  if (question !== "compare" && question !== "change") {
    return null;
  }

  if (unit === undefined) {
    return "Supply options.unit, the quantity per mark.";
  }

  const maximum = question === "compare" ? 30 : 20;

  const spans = rows.map((row) =>
    question === "compare"
      ? Number(row.value)
      : Math.abs(Number(row.after) - Number(row.before))
  );

  const ticks = Math.max(...spans) / unit;

  return ticks < 3 || ticks > maximum
    ? `The largest span gives ${Math.round(ticks)} ticks. Set options.unit for 3 to ${maximum}.`
    : null;
};

const checked = (
  kind: ChartKind,
  payload: Record<string, z.core.util.JSONType>
): Decision => {
  const check = charts[kind].validate(payload);

  return check.ok
    ? { chart: { kind, payload }, ok: true }
    : {
        ok: false,
        problems: check.issues.map((i) => `${i.pointer} ${i.message}`),
      };
};

const printsDistinctly = (
  columns: string[],
  rows: Row[],
  format: FormatDescriptor
) => {
  // The marks and their printed values must tell the same story.
  const print = resolveFormat(format);

  const values = rows.flatMap((row) =>
    columns.flatMap((key) => {
      const value = row[key];

      return !["coverage", "date", "label", "x"].includes(key) && value !== null
        ? [Number(value)]
        : [];
    })
  );

  return new Set(values.map(print)).size === new Set(values).size;
};

const forEdition = (
  id: Registered,
  source: Row[],
  choice: Extract<ChartSelection, { result: "chart" }>["primary"],
  rows: Row[],
  format: FormatDescriptor,
  options: ChartOptions
): Decision => {
  const { kind } = choice;
  const { emphasis, unit, unitNote } = options;

  const payload = z
    .record(z.string(), z.json())
    .parse({ ...choice.payload, format });

  if (id === "F5") {
    const result = tickRowsSchema.safeParse({
      data: rows,
      emphasis,
      format,
      unit,
      unitNote: `${unitNote} · ${unit} per tick`,
    });

    if (!result.success) {
      return { ok: false, problems: result.error.issues.map((i) => i.message) };
    }

    return {
      chart: { kind: "tick-rows", payload: z.json().parse(result.data) },
      ok: true,
    };
  }

  if (kind === "hairline-line") {
    payload.unitNote = `${unitNote} · Hollow dots mark weekends`;
  }

  if (kind === "hairline-area") {
    const period = rows.length - 1 > WEEKLY_SPAN ? "months" : "Mondays";
    payload.unitNote = `${unitNote} · Pale stems mark ${period}`;
  }

  const marks = referenceMarks(id, source, resolveFormat(format));

  if (
    "hero" in marks &&
    marks.hero !== undefined &&
    !marks.hero.includes(emphasis ?? "")
  ) {
    return reject("The emphasized name must be one of the flagged points.");
  }

  Object.assign(payload, marks);

  if (kind === "dumbbell-queue" && unit !== undefined) {
    return checked(kind, { ...payload, unit });
  }

  if (kind === "slope") {
    return checked(kind, { ...payload, narrowFormat: format });
  }

  if (kind === "range-dots") {
    return checked(kind, { ...payload, formatMargin: format });
  }

  return checked(kind, payload);
};

const optionsByQuestion: Record<Question, DrawingOption[]> = {
  change: ["emphasis", "labels", "unit"],
  compare: ["emphasis", "unit"],
  overtake: ["emphasis", "labels"],
  relationship: ["emphasis", "yLabel"],
  trajectory: ["emphasis"],
  uncertainty: [],
  volume: ["emphasis"],
};

const standard = (
  id: Registered,
  source: Row[],
  options: ChartOptions
): Decision => {
  const question = registered[id];
  const columns = fields[question];

  const missing = columns.filter(
    (column) =>
      source.length === 0 || source.some((row) => !Object.hasOwn(row, column))
  );

  if (missing.length > 0) {
    return reject(
      `${question} reads ${columns.join(", ")}. Missing ${missing.join(", ")}.`
    );
  }

  const rows: Row[] = source.map((row) =>
    Object.fromEntries(columns.map((column) => [column, row[column]]))
  );

  const { emphasis, unit } = options;

  const format = descriptor(options.format);

  if (question !== "uncertainty" && emphasis === undefined) {
    return reject("Name the subject of the headline in emphasis.");
  }

  checkOptions(options, optionsByQuestion[question]);

  const longest = id === "F5" ? 26 : 16;

  if (rows.some((row) => String(row.label ?? "").length > longest)) {
    return reject(`Use labels of ${longest} characters or fewer on a phone.`);
  }

  const issue = markProblem(question, rows, unit);

  if (issue !== null) {
    return reject(issue);
  }

  const pick = choose(question, rows, options);

  if (pick.result !== "chart") {
    return reject(
      pick.result === "none"
        ? pick.reason
        : "Choose the composition by its name."
    );
  }

  if (!printsDistinctly(columns, rows, format)) {
    return reject(
      "Different observations print the same number. Use more precision or convert the units in SQL."
    );
  }

  return forEdition(id, source, pick.primary, rows, format, options);
};

export const composeChart = (
  id: string,
  source: Row[],
  options: ChartOptions
): Decision => {
  try {
    if (isRegistered(id)) {
      return standard(id, source, options);
    }

    if (!isDrawing(id)) {
      return reject("Choose a drawing from browse-drawings.");
    }

    const payload = sheetSchema.parse({ observations: source, options });
    // Run the same checks and data binding the reader will see before the
    // desk can spend a fact check or file the story.
    onPaper(id, payload, phone);

    return { chart: { kind: id, payload }, ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        ok: false,
        problems: error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join(".")} ${i.message}`),
      };
    }

    if (error instanceof InvalidDrawingError) {
      return reject(error.message);
    }

    throw error;
  }
};

// Try each proposed treatment against the same complete query result.
// An agent gets concrete corrections without sending a half-made story to a judge.
export const checkDrawings = (
  rows: Row[],
  proposals: { drawing: string; options: ChartOptions }[]
) =>
  proposals.map(({ drawing, options }) => {
    const result = composeChart(drawing, rows, options);

    return result.ok
      ? { drawing, fits: true }
      : { drawing, fits: false, problems: result.problems };
  });
