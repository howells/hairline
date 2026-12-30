import { z } from "zod";

import { highestIndex, lowestIndex } from "../charts/board/extremes";
import { TimeLines } from "../charts/board/time-lines";
import {
  axis,
  dated,
  leading,
  level,
  multi,
  pivot,
  plate,
  restAt,
  signed,
  timeline,
} from "./board-data";
import { day, insist, periods } from "./recipe";
import type { Ink } from "./recipe";

const points = (dates: Date[], values: number[]) =>
  dates.map((date, i) => ({ date, value: values[i] }));

const scale = (values: number[], ink: Ink, zero = true) => ({
  ...axis(values, zero),
  format: ink.format,
});

/** Two or more named series on one scale, the emphasized one first. */
const lines = (
  rows: z.infer<typeof multi>[],
  ink: Ink,
  limits: { max: number; min: number }
) => {
  const { dates, series } = pivot(rows, limits);
  const times = timeline(dates);
  const ordered = leading(series, ink);

  return {
    series: ordered.map((s, i) => ({
      data: points(times, s.values),
      format: ink.format,
      name: s.name,
      tone: i === 0 ? (1 as const) : (2 as const),
    })),
    values: ordered.map((s) => s.values),
    y: {
      ...scale(
        rows.map((r) => r.value),
        ink
      ),
      title: ink.yLabel,
    },
  };
};

const paired = {
  max: 800,
  min: 4,
  takes: ["emphasis" as const, "yLabel" as const],
};

const single = { max: 400, min: 2, takes: ["emphasis" as const] };

export const time = {
  D1: plate(
    "Rows date, series, value: exactly 2 nonnegative series (names up to 14 characters) on one unit, every date in both, ordered by date over 31+ days; options.emphasis names the ink series, options.yLabel the scale.",
    multi,
    paired,
    (rows, ink) => {
      const { series, values, y } = lines(rows, ink, { max: 2, min: 2 });

      return (
        <TimeLines
          future="none"
          fill="gap"
          height={320}
          label={ink.unitNote}
          readout="tags"
          rest={highestIndex(values[0])}
          series={series}
          y={y}
        />
      );
    }
  ),
  D10: plate(
    "Rows date, value: signed change on a year earlier, ordered by date over 31+ days; options.emphasis is the date to mark.",
    dated,
    single,
    (rows, ink) => {
      const dates = rows.map((r) => r.date);
      const format = signed(ink);

      return (
        <TimeLines
          future="none"
          height={320}
          label={ink.unitNote}
          readout="legend"
          rest={restAt(dates, ink, rows.length - 1)}
          series={[
            {
              data: points(
                timeline(dates),
                rows.map((r) => r.value)
              ),
              format,
              name: "Change",
              tone: 1,
            },
          ]}
          y={{ ...axis(rows.map((r) => r.value)), format, side: "right" }}
          zero
        />
      );
    }
  ),
  D11: plate(
    "Rows date, before, after: nonnegative readings for matching points of two periods, dated in the later period and ordered over 31+ days; options.labels is [earlier, later] (up to 12 characters each).",
    z.strictObject({
      after: z.number().nonnegative(),
      before: z.number().nonnegative(),
      date: day,
    }),
    { max: 400, min: 2, takes: ["labels", "yLabel"] },
    (rows, ink) => {
      const [before, after] = periods(ink);
      insist(
        before.length <= 12 && after.length <= 12,
        "Keep options.labels to 12 characters."
      );
      const dates = timeline(rows.map((r) => r.date));
      const gaps = rows.map((r) => Math.abs(r.after - r.before));

      return (
        <TimeLines
          future="none"
          endLabels={{ others: "years" }}
          height={320}
          label={ink.unitNote}
          rest={highestIndex(gaps)}
          series={[
            {
              data: points(
                dates,
                rows.map((r) => r.after)
              ),
              format: ink.format,
              name: after,
              tone: 1,
            },
            {
              data: points(
                dates,
                rows.map((r) => r.before)
              ),
              format: ink.format,
              name: before,
              tone: 2,
            },
          ]}
          y={{
            ...scale(
              rows.flatMap((r) => [r.before, r.after]),
              ink
            ),
            title: ink.yLabel,
          }}
        />
      );
    }
  ),
  D12: plate(
    "Rows date, value: one nonnegative series ordered by date over 31+ days; options.emphasis is the date to read out (default the lowest).",
    level,
    single,
    (rows, ink) => {
      const dates = rows.map((r) => r.date);
      const values = rows.map((r) => r.value);

      return (
        <TimeLines
          future="none"
          fill="area"
          height={320}
          label={ink.unitNote}
          readout="figure"
          rest={restAt(dates, ink, lowestIndex(values))}
          series={[
            {
              data: points(timeline(dates), values),
              format: ink.format,
              tone: 1,
            },
          ]}
          texture="stipple"
          y={{ ...scale(values, ink), side: "right" }}
        />
      );
    }
  ),
  D18: plate(
    "Rows date, value, limit: one series against a lower limit repeated on every row, ordered by date over 31+ days; values below it turn red. options.emphasis is the date to read out (default the lowest).",
    z.strictObject({ date: day, limit: z.number(), value: z.number() }),
    single,
    (rows, ink) => {
      const dates = rows.map((r) => r.date);
      const values = rows.map((r) => r.value);
      const [{ limit }] = rows;
      insist(
        rows.every((r) => r.limit === limit),
        "Repeat one limit on every row."
      );

      return (
        <TimeLines
          future="none"
          dateReadout
          fill="area"
          height={320}
          label={ink.unitNote}
          readout="value"
          rest={restAt(dates, ink, lowestIndex(values))}
          series={[
            {
              data: points(timeline(dates), values),
              format: ink.format,
              tone: 1,
            },
          ]}
          texture="screen"
          threshold={{
            alert: "below",
            label: `Limit ${ink.format(limit)}`,
            value: limit,
          }}
          y={{ ...scale([...values, limit], ink, false), side: "right" }}
        />
      );
    }
  ),
  D20: plate(
    "Rows date, series, value: 3 to 11 nonnegative series on one index (names up to 14 characters), every date in each, ordered by date over 31+ days; options.emphasis names the ink series (default the highest at the end), options.yLabel the scale.",
    multi,
    { ...paired, max: 2000, min: 6 },
    (rows, ink) => {
      const { dates } = pivot(rows, { max: 11, min: 3 });

      const top = rows
        .filter((r) => r.date === dates.at(-1))
        .toSorted((a, b) => b.value - a.value)[0].series;

      const { series, y } = lines(
        rows,
        { ...ink, emphasis: ink.emphasis ?? top },
        { max: 11, min: 3 }
      );

      return (
        <TimeLines
          future="none"
          cursorAtRest={false}
          endLabels={{ named: 4, others: "series" }}
          height={340}
          label={ink.unitNote}
          readout="pooled"
          rest={dates.length - 1}
          series={series}
          y={y}
        />
      );
    }
  ),
  D3: plate(
    "Rows date, series, value: exactly 2 nonnegative series such as peak and mean (names up to 14 characters), every date in both, ordered by date over 31+ days; the area between them is banded. options.emphasis names the ink series, options.yLabel the scale.",
    multi,
    paired,
    (rows, ink) => {
      const { series, values, y } = lines(rows, ink, { max: 2, min: 2 });

      return (
        <TimeLines
          future="none"
          fill="band"
          height={320}
          label={ink.unitNote}
          rest={highestIndex(values[0])}
          series={series}
          texture="rules"
          y={y}
        />
      );
    }
  ),
};
