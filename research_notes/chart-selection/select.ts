// A local contract probe. The caller owns the editorial claim and the source.
// The renderer receives original values, never numbers generated from the claim.
import { charts } from "@howells/hairline/schema";
import type { ChartKind, Payload } from "@howells/hairline/schema";
import { z } from "zod";

import {
  consecutive,
  exceptionProblem,
  exceptions,
  runProblem,
  seasons,
} from "./evidence";

const name = z.string().trim().min(1);
const label = z.strictObject({ label: name });
const count = label.extend({ value: z.number().nullable() });
const pair = label.extend({ after: z.number(), before: z.number() });

const day = z.strictObject({
  date: z.iso.date(),
  value: z.number().nullable(),
});

export const brief = z.discriminatedUnion("question", [
  z.strictObject({
    perMark: z.number().positive(),
    question: z.literal("compare"),
    rows: z.array(count).min(2),
    unit: name,
  }),
  z.strictObject({
    periods: z.tuple([name, name]),
    question: z.enum(["change", "overtake"]),
    rows: z.array(pair).min(2),
    subject: name.optional(),
    unit: name,
  }),
  z.strictObject({
    question: z.enum(["trajectory", "volume"]),
    rows: z.array(day).min(2),
    unit: name,
  }),
  z.strictObject({
    question: z.literal("relationship"),
    rows: z.array(label.extend({ x: z.number(), y: z.number() })).min(3),
    xUnit: name,
    yUnit: name,
  }),
  z.strictObject({
    coverage: z.number().gt(0).lt(1),
    question: z.literal("uncertainty"),
    rows: z
      .array(
        label.extend({
          estimate: z.number(),
          high: z.number(),
          low: z.number(),
        })
      )
      .min(1),
    unit: name,
  }),
  seasons,
  exceptions,
]);

export type Brief = z.infer<typeof brief>;

const recipes = {
  "peak-and-run": {
    avoid:
      "Two independent lines can conceal consecutive days and unequal scales.",
    channels: {
      marks:
        "Bar from the threshold for exceedances, SVG squares below it, HRule and Tick for the longest run.",
      x: "Aligned day of season with a shared x pointer.",
      y: "Common linear scale in the observed unit, one panel per year.",
    },
    parts: ["Plot", "ChartSvg", "Pointer", "HRule", "Tick", "Bar", "Label"],
    why: "Align the two calendars. Start each hot column at the threshold and bracket the longest spell. A peak alone loses duration.",
  },
  "weekday-exceptions": {
    avoid:
      "A calendar locates dates but cannot establish the gap. A box alone drops the identities.",
    channels: {
      marks:
        "Stem for ordinary observations and their medians, Dot for events, VRule for the closest edges.",
      x: "One linear scale for all readings. Never shift a value to resolve a collision.",
      y: "One band per weekday. Separate colliding events inside their band.",
    },
    parts: [
      "Plot",
      "ChartSvg",
      "Pointer",
      "Stem",
      "Dot",
      "VRule",
      "Label",
      "HRule",
      "Tick",
    ],
    why: "Place each flagged date among its own weekday peers. Use a shared quantity axis and show the closest edges of both groups.",
  },
} as const;

interface Candidate {
  kind: ChartKind;
  payload: { readonly [key: string]: Payload; title?: string };
  why: string;
  avoid: string;
}

const decline = (reason: string) => ({ reason, result: "none" as const });

const unique = (items: readonly unknown[]) =>
  new Set(items).size === items.length;

const distinct = (items: readonly unknown[]) => new Set(items).size >= 2;
const format = { maximumFractionDigits: 10 };
const list = new Intl.ListFormat("en-GB");

// This is the count geometry used by both RungBars and Daily's TickRows.
// Run the same check after choosing the actual unit for the destination.
export const countProblem = (values: number[], unit: number) => {
  if (values.some((v) => v < 0)) {
    return "Negative values stand as empty columns. Use a signed baseline.";
  }

  if (!distinct(values)) {
    return "There is no observed difference to compare.";
  }

  const marks = values.map((v) => Math.round(v / unit));

  if (marks.some((n, i) => n === 0 && values[i] !== 0)) {
    return "A positive value would disappear at this mark size.";
  }

  if (new Set(marks).size !== new Set(values).size) {
    return "Different values would have identical rung counts.";
  }

  return null;
};

const offer = (primary: Candidate, ...alternatives: Candidate[]) => {
  for (const choice of [primary, ...alternatives]) {
    const checked = charts[choice.kind].validate(choice.payload);

    if (!checked.ok) {
      const details = checked.issues
        .map((i) => `${i.pointer} ${i.message}`)
        .join(" / ");

      return decline(`${choice.kind} ${details}`);
    }
  }

  return { alternatives, primary, result: "chart" as const };
};

type For<Q extends Brief["question"]> = Extract<Brief, { question: Q }>;

const compare = (s: For<"compare">) => {
  const values = s.rows.flatMap((d) => (d.value === null ? [] : [d.value]));
  const issue = countProblem(values, s.perMark);

  if (issue !== null) {
    return decline(issue);
  }

  // countingUnit in src/charts/util.ts increases the unit above 500 rungs.
  if (values.some((v) => v / s.perMark > 500)) {
    return decline(
      "The drawing would override this unit. Choose a larger, explicit unit and recheck the differences."
    );
  }

  const maximum = Math.max(...values);
  const leaders = s.rows.filter((d) => d.value === maximum);

  const names = list.format(leaders.map((row) => row.label));

  return offer({
    avoid: "Withheld values are gaps. Do not infer a ranking for them.",
    kind: "rung-bars",
    payload: {
      data: s.rows,
      emphasis: leaders.length === 1 ? leaders[0].label : null,
      format,
      title:
        leaders.length > 1
          ? `${s.unit} · ${names} tie for the highest observed value at ${maximum}`
          : s.unit,
      unit: s.perMark,
      unitNote: `${s.unit} · ${s.perMark} per rung`,
    },
    why: "A common zero and distinct rung counts compare the observed magnitudes.",
  });
};

const matched = (s: For<"change" | "overtake">) => {
  const { periods, rows, subject, unit } = s;

  if (!unique(periods)) {
    return decline("Two distinct period names are required.");
  }

  const max = charts.slope.limits.categories?.max;

  if (max !== undefined && rows.length > max) {
    return decline("Too many paired rows. Do not truncate named subjects.");
  }

  if (rows.every((d) => d.before === d.after)) {
    return decline("No row changed.");
  }

  if (subject !== undefined && !rows.some((d) => d.label === subject)) {
    return decline("The named subject is missing from the rows.");
  }

  const overtakers = rows.filter((a) =>
    rows.some(
      (b) =>
        (subject === undefined || b.label === subject) &&
        a.before < b.before &&
        a.after > b.after
    )
  );

  if (s.question === "overtake" && overtakers.length === 0) {
    return decline(
      "No matching pair reversed order. A tie is not an overtake."
    );
  }

  const shared = { alert: "none", format, labels: periods, unitNote: unit };

  const slope: Candidate = {
    avoid: "Check both label columns where values bunch together.",
    kind: "slope",
    payload: {
      ...shared,
      emphasis: subject,
      narrowFormat: format,
      rows: rows.map((d) => ({ from: d.before, name: d.label, to: d.after })),
    },
    why:
      subject !== undefined && s.question === "overtake"
        ? `${list.format(overtakers.map((d) => d.label))} overtook ${subject} between ${periods[0]} and ${periods[1]}. The crossing lines show the reversal.`
        : "Slopes show direction and changes of order for matched pairs.",
  };

  const pairs: Candidate = {
    avoid:
      "Difficult to follow changes of rank across rows. Close endpoints can merge.",
    kind: "dumbbell-queue",
    payload: { ...shared, data: rows, emphasis: subject },
    why: "Each row puts the size and direction of a gap on the same ruler.",
  };

  return s.question === "overtake" ? offer(slope, pairs) : offer(pairs, slope);
};

const timed = (s: For<"volume" | "trajectory">) => {
  if (!consecutive(s.rows)) {
    return decline(
      "Provide consecutive calendar days with explicit nulls for gaps."
    );
  }

  if (
    !s.rows.some(
      (d, i) =>
        i > 0 &&
        d.value !== null &&
        s.rows[i - 1].value !== null &&
        s.rows[i - 1].value !== d.value
    )
  ) {
    return decline("No varying connected readings to trace.");
  }

  const payload = { data: s.rows, format, unitNote: s.unit };

  const line: Candidate = {
    avoid:
      "Do not infer continuity across gaps. Check weekly labels at the intended width.",
    kind: "hairline-line",
    payload,
    why: "Trace one daily measure and preserve missing observations as breaks.",
  };

  if (s.question === "trajectory") {
    return offer(line);
  }

  if (s.rows.some((d) => d.value !== null && d.value < 0)) {
    return decline(
      "Volume requires a meaningful zero and nonnegative values. Reframe as a signed trajectory."
    );
  }

  return offer(
    {
      avoid:
        "An area overstates arbitrary baselines and conceals fine movements.",
      kind: "hairline-area",
      payload,
      why: "Fill from a meaningful zero shows how much was present on each day.",
    },
    line
  );
};

const relationship = (s: For<"relationship">) => {
  if (!distinct(s.rows.map((d) => d.x)) || !distinct(s.rows.map((d) => d.y))) {
    return decline("The proposed relationship needs variation on both axes.");
  }

  if (!unique(s.rows.map((d) => JSON.stringify([d.x, d.y])))) {
    return decline(
      "Several records occupy the same point. Show multiplicity first."
    );
  }

  return offer({
    avoid: "Do not claim causation or connect subjects with a line.",
    kind: "plumb-scatter",
    payload: {
      data: s.rows,
      format,
      formatX: format,
      unitNote: s.xUnit,
      yLabel: s.yUnit,
    },
    why: "Two measurements of the same subjects belong on independent axes.",
  });
};

const uncertainty = (s: For<"uncertainty">) => {
  if (
    s.rows.some(
      (d) => d.estimate < d.low || d.estimate > d.high || d.low === d.high
    )
  ) {
    return decline("Each estimate needs a genuine enclosing interval.");
  }

  return offer({
    avoid: "A bar alone suppresses both interval endpoints.",
    kind: "range-dots",
    payload: {
      coverage: s.coverage,
      data: s.rows,
      format,
      formatMargin: format,
      unitNote: s.unit,
    },
    why: "Compare the estimates without erasing their published uncertainty.",
  });
};

const compose = (
  s: For<"peak-and-run" | "weekday-exceptions">,
  target: "registry" | "react"
) => {
  const issue =
    s.question === "peak-and-run" ? runProblem(s) : exceptionProblem(s);

  if (issue !== null) {
    return decline(issue);
  }

  const recipe = recipes[s.question];

  if (target === "registry") {
    return decline(
      `No registered renderer preserves this comparison. ${recipe.avoid}`
    );
  }

  return {
    bindings: s,
    recipe: s.question,
    result: "compose" as const,
    ...recipe,
  };
};

export const select = (
  input: Payload,
  target: "registry" | "react" = "registry"
) => {
  const parsed = brief.safeParse(input);

  if (!parsed.success) {
    return decline(
      parsed.error.issues
        .map((i) => `${i.path.join(".")} ${i.message}`)
        .join(" / ")
    );
  }

  const s = parsed.data;

  if (s.question === "peak-and-run" || s.question === "weekday-exceptions") {
    return compose(s, target);
  }

  if (!unique(s.rows.map((d) => ("date" in d ? d.date : d.label)))) {
    return decline(
      "Identify each row uniquely. Do not aggregate duplicates silently."
    );
  }

  if (s.question === "compare") {
    return compare(s);
  }

  if ("periods" in s) {
    return matched(s);
  }

  if (s.question === "uncertainty") {
    return uncertainty(s);
  }

  if (s.question === "relationship") {
    return relationship(s);
  }

  return timed(s);
};
