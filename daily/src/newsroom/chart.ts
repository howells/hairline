// SQL supplies the observations. The desk describes the editorial question.
// Hairline chooses the drawing. Daily accepts only its checked renderers.
import {
  charts,
  FORMAT_PRESETS,
  formatSchema,
  resolveFormat,
  selectChart,
} from "@howells/hairline/schema";
import type {
  ChartBrief,
  ChartKind,
  ChartSelection,
  FormatDescriptor,
} from "@howells/hairline/schema";
import { z } from "zod";

import type { Row } from "./datasets";

export const QUESTIONS = [
  "overtake",
  "change",
  "trajectory",
  "volume",
  "relationship",
  "uncertainty",
  "compare",
] as const satisfies readonly ChartBrief["question"][];

type Question = (typeof QUESTIONS)[number];

const MOST_ROWS = 14;
const PAIR = ["label", "before", "after"];
const SERIES = ["date", "value"];

const evidence: Record<Question, { columns: string[]; purpose: string }> = {
  change: {
    columns: PAIR,
    purpose:
      "Size and direction of changes between two named periods, up to 12 pairs.",
  },
  compare: {
    columns: ["label", "value"],
    purpose: `Two to ${MOST_ROWS} named, nonnegative quantities. A difference must survive counting in whole marks.`,
  },
  overtake: {
    columns: PAIR,
    purpose:
      "A real reversal between two periods. Emphasise the subject overtaken. Up to 12 pairs.",
  },
  relationship: {
    columns: ["label", "x", "y"],
    purpose:
      "Two measured quantities on the same subjects. Name both axes. 3 to 20 subjects.",
  },
  trajectory: {
    columns: SERIES,
    purpose:
      "Movement in a daily series. Keep missing days as null. Signed values allowed.",
  },
  uncertainty: {
    columns: ["label", "estimate", "low", "high", "coverage"],
    purpose:
      "Estimates and published intervals. Supply the same coverage fraction from the source in every row. Up to 12 estimates.",
  },
  volume: {
    columns: SERIES,
    purpose:
      "Daily amounts with a meaningful zero, such as hours of daylight. Keep gaps.",
  },
};

export const questionGuide = QUESTIONS.map((question) => {
  const { columns, purpose } = evidence[question];

  return `- ${question} (${columns.join(", ")}). ${purpose}`;
}).join("\n");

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

export const editionChartSchema = z.object({
  kind: z.enum(kinds),
  payload: z.json(),
});

type EditionChart = z.infer<typeof editionChartSchema>;

// Daily sets longer names in rows, reserving columns for the two-item
// comparison below TickRows' three-row minimum.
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

export const optionsSchema = z.object({
  emphasis: z
    .string()
    .min(1)
    .optional()
    .describe(
      "The exact label or date the headline concerns. Required except for uncertainty. For overtake name the subject that lost its lead."
    ),
  format: z
    .enum([...FORMAT_PRESETS, "exact"])
    .describe(
      "Use exact for precise decimals. percent takes fractions (0.12 prints 12%)."
    ),
  labels: z
    .tuple([z.string(), z.string()])
    .optional()
    .describe("For change or overtake, name the two periods in order."),
  unit: z
    .number()
    .positive()
    .optional()
    .describe(
      "For compare, the quantity per mark. The largest value must draw 3 to 30 marks. For change, 3 to 20 across the largest gap."
    ),
  unitNote: z
    .string()
    .min(1)
    .max(56)
    .describe(
      "The measure and unit, e.g. Tropical storms. The scale per mark is added automatically. For relationship this names x."
    ),
  yLabel: z
    .string()
    .optional()
    .describe("For relationship, the measure and unit on the y axis."),
});

type ChartOptions = z.infer<typeof optionsSchema>;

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

  if (kind === "rung-bars" && rows.length > 2) {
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

export const composeChart = (
  question: Question,
  source: Row[],
  options: ChartOptions
): Decision => {
  const { columns } = evidence[question];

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

  const format =
    options.format === "exact" ? { maximumFractionDigits: 10 } : options.format;

  if (question !== "uncertainty" && emphasis === undefined) {
    return reject("Name the subject of the headline in emphasis.");
  }

  if (question === "uncertainty" && emphasis !== undefined) {
    return reject("Intervals show the full set. Leave emphasis out.");
  }

  const longest = question === "compare" && rows.length > 2 ? 26 : 16;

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
        : "Daily cannot publish a kit composition."
    );
  }

  if (!printsDistinctly(columns, rows, format)) {
    return reject(
      "Different observations print the same number. Use more precision or convert the units in SQL."
    );
  }

  return forEdition(pick.primary, rows, format, options);
};
