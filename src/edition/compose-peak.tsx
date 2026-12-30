// Two periods on one calendar and one scale: how high each went, and for how long.
import { scaleLinear } from "d3-scale";
import { z } from "zod";

import { Bar, Dot } from "../charts/markers";
import { HRule, Stem, Tick } from "../charts/rules";
import { ChartSvg } from "../charts/svg";
import { Label } from "../charts/text";
import { sansWidth } from "../charts/util";
import { runProblem, season } from "../schema/selection/calendar";
import { layersSchema } from "./compose-layers";
import { day, insist, recipe } from "./recipe";
import type { Ink } from "./recipe";

const rowsSchema = z
  .array(
    z.strictObject({ date: day, threshold: z.number(), value: z.number() })
  )
  .min(14)
  .max(240);

type Reading = z.infer<typeof rowsSchema>[number];

const marksSchema = z.object({
  context: layersSchema.shape.context.unwrap().extract(["square", "dot"]),
  primary: layersSchema.shape.primary.unwrap().extract(["bar", "stem"]),
  reference: layersSchema.shape.reference.unwrap(),
});

type Marks = z.infer<typeof marksSchema>;

const calendar = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-GB", {
    ...options,
    timeZone: "UTC",
  });

  return (iso: string) => format.format(new Date(iso));
};

const dayMonth = calendar({ day: "numeric", month: "short" });
const month = calendar({ month: "short" });

// Semibold runs a little wider than the measure: err wide.
const wide = (text: string) => Math.ceil(sansWidth(text, 12));

/** Split by year, then hold the two seasons to the shared selector's rule. */
const split = (rows: Reading[]) => {
  const [{ threshold }] = rows;

  insist(
    rows.every((r) => r.threshold === threshold),
    "Repeat one threshold on every row."
  );

  const years = [...new Set(rows.map((r) => r.date.slice(0, 4)))];

  insist(years.length === 2, "Supply exactly two calendar years.");

  const series = years.map((year) =>
    rows.flatMap(({ date, value }) =>
      date.startsWith(year) ? [{ date, value }] : []
    )
  );

  insist(
    series.every((s) => s.length >= 7 && s.length <= 120),
    "Each period needs 7 to 120 days."
  );

  const [a, b] = series;

  const problem = runProblem({
    question: "peak-and-run",
    series: [a, b],
    threshold,
    unit: "unit",
  });

  insist(problem === null, problem ?? "");

  return { panels: series.map((s) => season(s, threshold)), threshold };
};

interface Frame {
  format: Ink["format"];
  height: number;
  left: number;
  marks: Marks;
  peak: number;
  pitch: number;
  threshold: number;
  width: number;
  x: (i: number) => number;
  y: (value: number) => number;
  step: number;
  ticks: number[];
}

type Panel = ReturnType<typeof season>;

const frameFor = (
  panels: Panel[],
  threshold: number,
  ink: Ink,
  marks: Marks
): Frame => {
  const values = panels.flatMap((p) => p.readings.map((r) => r.value));
  const pitch = Math.floor((ink.height - 18) / panels.length);

  const scale = scaleLinear()
    .domain([Math.min(threshold, ...values), Math.max(threshold, ...values)])
    .nice(4)
    .range([pitch - 36, 30]);

  // A tick beside the threshold would print over its value.
  const ticks = scale
    .ticks(3)
    .filter((t) => Math.abs(scale(t) - scale(threshold)) >= 15);

  const left =
    Math.max(...[threshold, ...ticks].map((t) => wide(ink.format(t)))) + 8;

  const step = (ink.width - left) / panels[0].readings.length;

  return {
    format: ink.format,
    height: ink.height,
    left,
    marks,
    peak: Math.max(...values),
    pitch,
    step,
    threshold,
    ticks,
    width: ink.width,
    x: (i) => left + step * (i + 0.5),
    y: scale,
  };
};

const tone = (inRun: boolean, isPeak: boolean) => {
  if (isPeak) {
    return { fill: "fill-alert", stroke: "stroke-alert" };
  }

  return inRun
    ? { fill: "fill-ink", stroke: "stroke-ink" }
    : { fill: "fill-l3", stroke: "stroke-l3" };
};

const observations = ({ frame, p }: { frame: Frame; p: Panel }) => {
  const { marks, step, threshold, x, y } = frame;
  const w = Math.max(2, Math.min(6, Math.floor(step) - 1));
  const base = y(threshold);

  return p.readings.map((d, i) => {
    const top = y(d.value);

    if (d.value < threshold) {
      return marks.context === "square" ? (
        <rect
          className="fill-l4"
          height={2}
          key={d.date}
          width={2}
          x={x(i) - 1}
          y={top - 1}
        />
      ) : (
        <Dot className="fill-l4" cx={x(i)} cy={top} key={d.date} size="xs" />
      );
    }

    if (d.value === threshold) {
      return (
        <rect
          className="fill-l3"
          height={2}
          key={d.date}
          width={w}
          x={x(i) - w / 2}
          y={top - 1}
        />
      );
    }

    const inRun = i >= p.start && i < p.start + p.longest;
    const { fill, stroke } = tone(inRun, d.value === frame.peak);

    return marks.primary === "bar" ? (
      <Bar
        className={fill}
        dir="up"
        h={base - top}
        key={d.date}
        w={w}
        x={x(i) - w / 2}
        y={top}
      />
    ) : (
      <Stem className={stroke} hero key={d.date} x={x(i)} y0={top} y1={base} />
    );
  });
};

/** The bracket under the longest run, named beside it or, lacking room, below. */
const bracket = ({ frame, p }: { frame: Frame; p: Panel }) => {
  const { left, pitch, step, width, x } = frame;
  const end = p.start + p.longest - 1;
  const from = x(p.start) - step / 2;
  const to = x(end) + step / 2;
  const at = pitch - 26;

  const dates = `${dayMonth(p.readings[p.start].date)}–${dayMonth(
    p.readings[end].date
  )}`;

  const short = `${p.longest} in a row`;
  const text = width < 520 ? short : `${short}, ${dates}`;
  const room = wide(text) + 7;
  const after = to + room <= width;
  const before = from - room >= left;
  const half = wide(text) / 2;

  const beside = {
    anchor: after ? ("start" as const) : ("end" as const),
    x: after ? to + 7 : from - 7,
    y: at,
  };

  const below = {
    anchor: "middle" as const,
    x: Math.max(half, Math.min(width - half, (from + to) / 2)),
    y: at + 13,
  };

  return (
    <>
      <HRule className="stroke-ink" kind="plain" x0={from} x1={to} y={at} />
      <Tick rise x={from} y={at} />
      <Tick rise x={to} y={at} />
      <Label middle voice="value" {...(after || before ? beside : below)}>
        {text}
      </Label>
    </>
  );
};

const panel = ({ frame, p }: { frame: Frame; p: Panel }) => {
  const { format, left, marks, threshold, ticks, width, y } = frame;
  const max = p.readings[p.peak];
  const total = `${p.year} · ${p.total} days ≥ ${format(threshold)}`;
  const top = `${format(max.value)} · ${dayMonth(max.date)}`;

  insist(
    wide(total) + wide(top) + 8 <= width,
    "The panel headings do not fit. Use a shorter number format."
  );

  return (
    <>
      <Label voice="value" x={0} y={12}>
        {total}
      </Label>
      <Label anchor="end" voice="label" x={width - 1} y={12}>
        {top}
      </Label>
      {[...ticks, threshold].map((t) => (
        <g key={t}>
          {t === threshold ? (
            <HRule
              className="stroke-ink"
              kind="plain"
              strokeDasharray={marks.reference === "dotted" ? "1 3" : undefined}
              x0={left}
              x1={width}
              y={y(t)}
            />
          ) : (
            <HRule kind="grid" x0={left} x1={width} y={y(t)} />
          )}
          <Label anchor="end" middle voice="axis" x={left - 6} y={y(t)}>
            {format(t)}
          </Label>
        </g>
      ))}
      {observations({ frame, p })}
      {bracket({ frame, p })}
    </>
  );
};

/** Month names under the shared calendar, skipping any that would collide. */
const monthNames = ({ frame, p }: { frame: Frame; p: Panel }) => {
  const { height, width, x } = frame;
  const last = p.readings.length - 1;

  const starts = p.readings.flatMap((r, i) =>
    i > 0 && r.date.endsWith("-01") ? [i] : []
  );

  let free = 0;

  return [0, ...(starts.length === 0 ? [last] : starts)].map((i) => {
    const { date } = p.readings[i];
    const text = date.endsWith("-01") ? month(date) : dayMonth(date);
    const size = wide(text);
    const at = Math.min(x(i), width - size);

    if (at < free) {
      return null;
    }

    free = at + size + 8;

    return (
      <Label key={date} voice="axis" x={at} y={height - 4}>
        {text}
      </Label>
    );
  });
};

const draw = (rows: Reading[], ink: Ink) => {
  const marks = marksSchema.parse({
    context: "square",
    primary: "bar",
    reference: "solid",
    ...ink.layers,
  });

  const { panels, threshold } = split(rows);
  const frame = frameFor(panels, threshold, ink, marks);

  const desc = panels
    .map(
      (p) =>
        `${p.year} had ${p.total} days at or above ${ink.format(
          threshold
        )}, ${p.longest} in a row at most, and peaked at ${ink.format(
          p.readings[p.peak].value
        )}.`
    )
    .join(" ");

  return (
    <ChartSvg
      desc={desc}
      height={ink.height}
      label={ink.unitNote}
      width={ink.width}
    >
      {panels.map((p, n) => (
        <g key={p.year} transform={`translate(0 ${n * frame.pitch})`}>
          {panel({ frame, p })}
        </g>
      ))}
      {monthNames({ frame, p: panels[0] })}
    </ChartSvg>
  );
};

export const peakAndRun = recipe(
  "Daily rows {date, value, threshold}, ordered, with no gaps or nulls: the same 7–120 calendar days in two years, one repeated threshold, where one year peaks higher and the other stays at or above it longer. layers: primary bar|stem, context square|dot, reference solid|dotted.",
  rowsSchema,
  ["layers"],
  draw
);
