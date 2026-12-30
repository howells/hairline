// Every day of a period on one scale, by weekday, with the named days picked out.
import { median } from "d3-array";
import { scaleLinear } from "d3-scale";
import { z } from "zod";

import { labelBox, touches } from "../charts/label-box";
import type { Box } from "../charts/label-box";
import { Dot, Ring } from "../charts/markers";
import { DOT } from "../charts/marks";
import { HRule, Stem, Tick, VRule } from "../charts/rules";
import { ChartSvg } from "../charts/svg";
import { Label } from "../charts/text";
import { sansWidth } from "../charts/util";
import {
  byWeekday,
  exceptionProblem,
  weekday,
} from "../schema/selection/calendar";
import { layersSchema } from "./compose-layers";
import { InvalidDrawingError, day, insist, recipe } from "./recipe";
import type { Ink } from "./recipe";

const rowsSchema = z
  .array(
    z.strictObject({
      date: day,
      event: z.string().trim().min(1).max(20).nullable(),
      value: z.number(),
    })
  )
  .min(14)
  .max(731);

type Reading = z.infer<typeof rowsSchema>[number];

const marksSchema = z.object({
  context: layersSchema.shape.context.unwrap().extract(["stem", "dot"]),
  primary: layersSchema.shape.primary.unwrap().extract(["dot", "ring"]),
  reference: layersSchema.shape.reference.unwrap(),
});

type Marks = z.infer<typeof marksSchema>;

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LEFT = 40;

const calendar = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const wide = (text: string) => Math.ceil(sansWidth(text, 12));

const check = (rows: Reading[]) => {
  const names = new Set(rows.flatMap((r) => r.event ?? []));

  insist(names.size === 1, "Give every flagged day the same event name.");

  const flagged = rows.map(({ date, event, value }) => ({
    date,
    event: event !== null,
    value,
  }));

  const problem = exceptionProblem({
    question: "weekday-exceptions",
    rows: flagged,
    unit: "unit",
  });

  insist(problem === null, problem ?? "");

  return { name: [...names][0], ...byWeekday(flagged) };
};

type Groups = ReturnType<typeof check>;

const frameFor = (rows: Reading[], ink: Ink) => {
  const values = rows.map((r) => r.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = (high - low) * 0.03;
  const top = 72;
  const pitch = Math.floor((ink.height - top - 43) / 6.5);
  const y = (i: number) => top + pitch * i + (i >= 5 ? 10 : 0);

  const x = scaleLinear()
    .domain([low - pad, high + pad])
    .range([LEFT, ink.width - 6]);

  return { axis: y(6) + pitch / 2 + 5, top, width: ink.width, x, y };
};

type Frame = ReturnType<typeof frameFor>;

/** Flagged days keep their value on x; only colliding dots move, up or down. */
const place = ({ events }: Groups, { x, y }: Frame) => {
  const dots: { date: string; value: number; x: number; y: number }[] = [];

  for (const d of events) {
    const at = { x: x(d.value), y: y(weekday(d.date)) };

    const offset = [0, -11, 11].find((dy) =>
      dots.every((p) => Math.hypot(at.x - p.x, at.y + dy - p.y) >= 9.5)
    );

    if (offset === undefined) {
      throw new InvalidDrawingError(
        "The flagged days cannot be separated. Use a shorter period."
      );
    }

    dots.push({ date: d.date, value: d.value, x: at.x, y: at.y + offset });
  }

  return dots;
};

type Dots = ReturnType<typeof place>;

/** The two lines at the closest edges of the flagged days and other weekdays. */
const edgesOf = (groups: Groups, frame: Frame, format: Ink["format"]) => {
  const { width, x } = frame;

  return [
    {
      anchor: "end" as const,
      baseline: 30,
      text: `${groups.name}: highest ${format(groups.highest)}`,
      value: groups.highest,
    },
    {
      anchor: "start" as const,
      baseline: 46,
      text: `Other weekdays: lowest ${format(groups.lowest)}`,
      value: groups.lowest,
    },
  ].map((edge) => {
    const size = wide(edge.text);

    insist(size <= width, "An edge label is too long for this width.");

    const near = edge.anchor === "end" ? x(edge.value) - 4 : x(edge.value) + 4;

    const at =
      edge.anchor === "end"
        ? Math.max(size, near)
        : Math.min(width - size, near);

    return { ...edge, at };
  });
};

/** Name the lowest and highest flagged days wherever a label has clear room. */
const extremes = (
  dots: Dots,
  taken: Box[],
  width: number,
  format: Ink["format"]
) => {
  const sorted = dots.toSorted((a, b) => a.value - b.value);
  const ends = [...new Set([sorted[0], sorted.at(-1) ?? sorted[0]])];
  const boxes = [...taken];

  const marks = dots.map((d) => ({
    x0: d.x - DOT.md,
    x1: d.x + DOT.md,
    y0: d.y - DOT.md,
    y1: d.y + DOT.md,
  }));

  return ends.map((d) => {
    const text = `${calendar.format(new Date(d.date))} · ${format(d.value)}`;

    const spot = [-10, 18, -21, 29]
      .flatMap((dy) =>
        (
          [
            ["start", 7],
            ["end", -7],
            ["middle", 0],
          ] as const
        ).map(([anchor, dx]) => {
          const at = { anchor, x: d.x + dx, y: d.y + dy };

          return { ...at, box: labelBox(text, at.x, at.y, anchor) };
        })
      )
      .find(
        ({ box }) =>
          box.x0 >= LEFT - 6 &&
          box.x1 <= width &&
          [...boxes, ...marks].every((other) => !touches(box, other, 0))
      );

    if (spot === undefined) {
      throw new InvalidDrawingError(
        "No clear room to name the outermost flagged days."
      );
    }

    boxes.push(spot.box);

    return { ...spot, date: d.date, text };
  });
};

const legend = ({ marks, name }: { marks: Marks; name: string }) => {
  const second = 24 + wide(name);

  return (
    <>
      {marks.primary === "dot" ? (
        <Dot className="fill-ink" cx={5} cy={8} size="md" />
      ) : (
        <Ring className="stroke-ink" cx={5} cy={8} size="md" weight="cursor" />
      )}
      <Label middle voice="label" x={15} y={8}>
        {name}
      </Label>
      <Stem className="stroke-ink" hero x={second} y0={1} y1={15} />
      <Label middle voice="label" x={second + 8} y={8}>
        Median of other days
      </Label>
    </>
  );
};

const ordinary = ({
  frame,
  groups,
  marks,
}: {
  frame: Frame;
  groups: Groups;
  marks: Marks;
}) => {
  const { width, x, y } = frame;

  return groups.groups.map((group, i) => {
    const middle = median(group, (d) => d.value);

    return (
      <g key={DAYS[i]}>
        <Label middle voice="label" x={0} y={y(i)}>
          {DAYS[i]}
        </Label>
        <HRule kind="grid" x0={LEFT} x1={width - 6} y={y(i)} />
        {group.map((d) =>
          marks.context === "stem" ? (
            <Stem
              className="stroke-l4"
              key={d.date}
              x={x(d.value)}
              y0={y(i) - 7}
              y1={y(i) + 7}
            />
          ) : (
            <Dot
              className="fill-l4"
              cx={x(d.value)}
              cy={y(i)}
              key={d.date}
              size="xs"
            />
          )
        )}
        {middle === undefined ? null : (
          <Stem
            className="stroke-ink"
            hero
            x={x(middle)}
            y0={y(i) - 11}
            y1={y(i) + 11}
          />
        )}
      </g>
    );
  });
};

/** Quantity ticks whose numbers have room, left to right. */
const clearTicks = ({ width, x }: Frame, format: Ink["format"]) => {
  const ticks: { at: number; text: string }[] = [];
  let free = LEFT - 8;

  for (const t of x.ticks(width < 520 ? 5 : 7)) {
    const text = format(t);
    const half = wide(text) / 2;

    if (x(t) - half >= free && x(t) + half <= width) {
      ticks.push({ at: x(t), text });
      free = x(t) + half + 8;
    }
  }

  return ticks;
};

const valueAxis = ({ frame, ink }: { frame: Frame; ink: Ink }) => (
  <>
    <HRule x0={LEFT} x1={frame.width - 6} y={frame.axis} />
    {clearTicks(frame, ink.format).map(({ at, text }) => (
      <g key={at}>
        <Tick x={at} y={frame.axis} />
        <Label anchor="middle" voice="axis" x={at} y={frame.axis + 21}>
          {text}
        </Label>
      </g>
    ))}
  </>
);

const draw = (rows: Reading[], ink: Ink) => {
  const marks = marksSchema.parse({
    context: "stem",
    primary: "dot",
    reference: "dotted",
    ...ink.layers,
  });

  const groups = check(rows);
  const frame = frameFor(rows, ink);
  const { top, width, x, y } = frame;
  const dots = place(groups, frame);
  const edges = edgesOf(groups, frame, ink.format);

  const names = extremes(
    dots,
    edges.map((e) => labelBox(e.text, e.at, e.baseline, e.anchor)),
    width,
    ink.format
  );

  return (
    <ChartSvg
      desc={`${groups.events.length} days marked ${groups.name} reached at most ${ink.format(
        groups.highest
      )}. Every other weekday reached at least ${ink.format(groups.lowest)}.`}
      height={ink.height}
      label={ink.unitNote}
      width={width}
    >
      {legend({ marks, name: groups.name })}
      {edges.map((e) => (
        <g key={e.anchor}>
          <VRule
            className="stroke-l3"
            kind="plain"
            strokeDasharray={marks.reference === "dotted" ? "1 3" : undefined}
            x={x(e.value)}
            y0={top - 16}
            y1={y(4) + 14}
          />
          <Label anchor={e.anchor} voice="value" x={e.at} y={e.baseline}>
            {e.text}
          </Label>
        </g>
      ))}
      {ordinary({ frame, groups, marks })}
      {dots.map((d) =>
        marks.primary === "dot" ? (
          <Dot className="fill-ink" cx={d.x} cy={d.y} key={d.date} size="md" />
        ) : (
          <Ring
            className="stroke-ink"
            cx={d.x}
            cy={d.y}
            key={d.date}
            size="md"
            weight="cursor"
          />
        )
      )}
      {names.map((n) => (
        <Label anchor={n.anchor} key={n.date} voice="label" x={n.x} y={n.y}>
          {n.text}
        </Label>
      ))}
      {valueAxis({ frame, ink })}
    </ChartSvg>
  );
};

export const weekdayExceptions = recipe(
  "One row per consecutive day {date, value, event}, event being one shared name (at most 20 characters) on the flagged weekdays and NULL otherwise, with all seven weekdays present and every flagged value below every ordinary weekday; about one year. layers: primary dot|ring, context stem|dot, reference solid|dotted.",
  rowsSchema,
  ["layers"],
  draw
);
