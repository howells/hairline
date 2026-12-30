// Match by an existing editorial job or data shape. The journalist can see
// alternatives and their limits without carrying every contract in every call.
import { z } from "zod";

import { drawings, isDrawing } from "../../../src/edition";
import gallery from "../../../src/gallery/charts.json";

export const registered = {
  D7: "overtake",
  F1: "compare",
  F12: "change",
  F2: "trajectory",
  F20: "relationship",
  F21: "relationship",
  F3: "volume",
  F5: "compare",
  F8: "relationship",
  R1: "compare",
  R2: "trajectory",
  R3: "change",
  R4: "relationship",
  R5: "volume",
  R6: "uncertainty",
} as const;

export type Registered = keyof typeof registered;

export type Question = (typeof registered)[Registered];

export const isRegistered = (id: string): id is Registered =>
  Object.hasOwn(registered, id);

const comparison =
  "label, value (nonnegative). options.unit per mark, 3–30 marks at the maximum. No erased differences.";

const days = "date, value on consecutive ISO days, NULL for gaps.";

const pairs =
  "label, before, after (matched subjects). options.labels names both periods.";

const change = `${pairs} options.unit per tick, 3–20 across the largest gap.`;

const points =
  "label, x, y. options.unitNote names x, options.yLabel names y. 3–20 points.";

const focus = `${points} Add focus (1 for 2–4 names incl. emphasis, 0 for peers).`;

const guides: Record<Registered, string> = {
  D7: `${pairs} A real rank reversal. Name the subject overtaken in emphasis.`,
  F1: `${comparison} Short columns.`,
  F12: change,
  F2: `${days} Signed readings allowed.`,
  F20: focus,
  F21: focus,
  F3: `${days} Amounts with a meaningful zero.`,
  F5: `${comparison} 3–14 rows. Labels up to 26 characters.`,
  F8: points,
  R1: `${comparison} Add target, the same cutoff on every row.`,
  R2: `${days} Add low, high, the same reference band on every row.`,
  R3: `${change} Add target, one actual threshold that a pair crossed.`,
  R4: `${points} Add xLow, xHigh, target, the same x band and y threshold throughout.`,
  R5: "date, value, low, high, coverage. Consecutive ISO days, nonnegative. NULL bounds and coverage until forecast begins, then published limits and a constant coverage fraction.",
  R6: "label, low, estimate, high, coverage (one published fraction). Up to 12 intervals. Omit emphasis.",
};

const guide = (id: string) => {
  if (isRegistered(id)) {
    return id === "R6"
      ? guides[id]
      : `${guides[id]} Give options.emphasis (label or date).`;
  }

  if (!isDrawing(id)) {
    throw new Error(`Missing drawing for ${id}`);
  }

  return drawings[id].guide;
};

const custom = [
  {
    component: "Peak and run",
    id: "peak-and-run",
    job: "timing",
    look: "Aligned daily panels with the peak, threshold and longest run marked.",
    phone: "Two periods on the same scales.",
    question: "Which period peaked higher and which stayed high for longer?",
    shape: "dates",
  },
  {
    component: "Weekday exceptions",
    id: "weekday-exceptions",
    job: "distribution",
    look: "One strip per weekday with highlighted exceptions and two reference lines.",
    phone: "Separate groups on one shared horizontal scale.",
    question: "How far below their weekday peers did the flagged days fall?",
    shape: "dates",
  },
];

const catalog = [...gallery, ...custom];

export const drawingGuide = catalog.map(
  ({ component, id, job, question, shape, look, phone }) => ({
    component,
    guide: guide(id),
    id,
    job,
    look,
    phone,
    question,
    shape,
  })
);

export const drawingId = z.enum(catalog.map((c) => c.id));

const jobs = [...new Set(catalog.map((entry) => entry.job))];
const shapes = [...new Set(catalog.map((entry) => entry.shape))];

export const menu = shapes
  .map(
    (shape) =>
      `${shape} — ${catalog
        .flatMap((c) => (c.shape === shape ? [`${c.id} ${c.component}`] : []))
        .join(", ")}`
  )
  .join("\n");

export const browseSchema = z
  .strictObject({
    ids: z.array(drawingId).min(1).max(8).optional(),
    job: z.enum(jobs).optional(),
    shape: z.enum(shapes).optional(),
  })
  .refine(
    (b) => b.job !== undefined || b.shape !== undefined || b.ids !== undefined,
    "Choose a job, data shape or specific ids."
  );

const summary = ({
  id,
  component,
  job,
  shape,
  question,
  look,
}: (typeof drawingGuide)[number]) => ({
  component,
  id,
  job,
  look,
  question,
  shape,
});

export const browseDrawings = ({
  ids,
  job,
  shape,
}: z.infer<typeof browseSchema>) => {
  const requested = new Set(ids);

  const matches = drawingGuide.filter(
    (c) =>
      (job === undefined || job === c.job) &&
      (shape === undefined || shape === c.shape) &&
      (ids === undefined || requested.has(c.id))
  );

  return matches.length === 0
    ? { error: "No match. Try the job or shape alone, or skip the pitch." }
    : {
        drawings: ids === undefined ? matches.map(summary) : matches,
      };
};
