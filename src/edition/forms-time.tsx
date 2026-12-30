import { z } from "zod";

import { Candlestick } from "../charts/basics/candlestick";
import { HairlineArea } from "../charts/basics/hairline-area";
import { RungBars } from "../charts/basics/rung-bars";
import { StreamRibbon } from "../charts/basics/stream-ribbon";
import { Facets } from "../charts/facets";
import { cadence, counted, scaleUnit, sum } from "./forms-shared";
import { day, insist, quantity, recipe } from "./recipe";
import { grid, named, short, table, within } from "./shape";

const DAY_MS = 86_400_000;
const utc = (date: string) => new Date(`${date}T00:00:00Z`);

/** Matched rows of date, series and value, as one list of values per series. */
const matched = (
  rows: { date: string; series: string; value: number }[],
  max: number
) => {
  const data = grid(
    rows.map((d) => ({ column: d.date, row: d.series, value: d.value }))
  );

  within(data.rows.length, 2, max, "series");
  cadence(data.cols);

  return { dates: data.cols, names: data.rows, values: data.values };
};

export const F16 = recipe(
  "Rows `date` (ISO), `series`, `value` (nonnegative, additive): 2–4 series (up to 10 characters) on the same 6–120 evenly spaced dates (days or calendar months) covering at least 330 days; each series must somewhere inside reach 15% of the largest total; unitNote gives the unit; band width, not height above a baseline, is the value.",
  table({ date: day, series: short.max(10), value: quantity }, 12, 480),
  [],
  (rows, ink) => {
    const { dates, names, values } = matched(rows, 4);
    within(dates.length, 6, 120, "dates");
    insist(
      utc(dates.at(-1) ?? "").getTime() - utc(dates[0]).getTime() >=
        330 * DAY_MS,
      "Cover at least 330 days."
    );
    const totals = dates.map((_, i) => sum(values.map((v) => v[i])));
    const widest = Math.max(...totals);
    insist(
      widest > 0 &&
        values.every((v) => Math.max(...v.slice(1, -1)) >= widest * 0.15),
      "Each series must reach 15% of the largest total to be named."
    );

    return (
      <StreamRibbon
        data={{
          dates: dates.map(utc),
          series: names.map((name, i) => ({ name, values: values[i] })),
        }}
        format={ink.format}
        height={ink.height}
        yearly={dates.every(
          (d, i) =>
            d.endsWith("-01-01") &&
            Number(d.slice(0, 4)) === Number(dates[0].slice(0, 4)) + i
        )}
      />
    );
  }
);

export const F17 = recipe(
  "Rows `date` (ISO), `open`, `high`, `low`, `close` (one instrument and unit): 5–30 daily sessions oldest first, gaps of at most 4 days, including a Monday; low ≤ open and close ≤ high; unitNote gives the unit and says hollow closed up, hatched or solid-latest, and closed days take no space; options.yLabel may give a short price unit.",
  table(
    {
      close: z.number(),
      date: day,
      high: z.number(),
      low: z.number(),
      open: z.number(),
    },
    5,
    30
  ),
  ["yLabel"],
  (rows, ink) => {
    const data = rows.map((d) => ({ ...d, date: utc(d.date) }));
    insist(
      data.every((d, i) => {
        const gap =
          i === 0
            ? 1
            : (d.date.getTime() - data[i - 1].date.getTime()) / DAY_MS;

        return gap >= 1 && gap <= 4;
      }),
      "Give daily sessions in order, at most 4 days apart."
    );
    insist(
      data.some((d) => d.date.getUTCDay() === 1),
      "Include a Monday, which dates the axis."
    );
    insist(
      data.every(
        (d) =>
          d.low <= Math.min(d.open, d.close) &&
          d.high >= Math.max(d.open, d.close)
      ),
      "Each open and close must lie between low and high."
    );
    insist(
      Math.max(...data.map((d) => d.high)) >
        Math.min(...data.map((d) => d.low)),
      "Prices need a range."
    );

    return (
      <Candlestick
        data={data}
        format={ink.format}
        formatPrice={ink.format}
        height={ink.height}
        unit={ink.yLabel}
      />
    );
  }
);

export const F18 = recipe(
  "Rows `date` (ISO), `series`, `value` (nonnegative level, one unit): 2–4 series (up to 14 characters) on the same 8–120 evenly spaced dates; one area panel each on a shared zero-based scale, headed by its latest value; unitNote gives the unit; options.emphasis may name a series.",
  table({ date: day, series: short, value: quantity }, 16, 480),
  ["emphasis"],
  (rows, ink) => {
    const { dates, names, values } = matched(rows, 4);
    within(dates.length, 8, 120, "dates");
    insist(
      rows.some((d) => d.value > 0),
      "Give at least one value above zero."
    );

    return (
      <Facets
        axis
        hero={named(ink.emphasis, names)}
        label={ink.unitNote}
        panels={names.map((name, i) => ({
          domain: [0, Math.max(...values[i])],
          key: name,
          name,
          value: ink.format(values[i].at(-1) ?? 0),
        }))}
      >
        {(cell) => (
          <HairlineArea
            data={dates.map((date, i) => ({
              date,
              value: values[cell.index][i],
            }))}
            domain={cell.domain}
            emphasis={cell.hero ? undefined : null}
            format={ink.format}
            height={Math.round(ink.height * 0.45)}
            valueAxis={cell.axis}
            width={cell.width}
          />
        )}
      </Facets>
    );
  }
);

export const F19 = recipe(
  "Rows `series`, `label`, `value` (nonnegative, one unit): 2–4 panels (series, up to 14 characters) each with the same 2–5 labels (up to 7) in one order; missing is not zero; options.unit is the amount per rung on every panel (each nonzero value within 10%, at most 30) and unitNote states it; header is the panel total; options.emphasis may name a series.",
  table({ label: short.max(7), series: short, value: quantity }, 4, 20),
  ["emphasis", "unit"],
  (rows, ink) => {
    const {
      cols,
      rows: names,
      values,
    } = grid(
      rows.map((d) => ({ column: d.label, row: d.series, value: d.value }))
    );

    within(names.length, 2, 4, "series");
    within(cols.length, 2, 5, "labels");
    const unit = scaleUnit(ink);
    const height = Math.round(ink.height * 0.45);
    counted(values.flat(), unit, Math.min(30, Math.floor((height - 60) / 4)));
    const max = Math.max(...values.flat());
    insist(max > 0, "Give at least one value above zero.");

    return (
      <Facets
        hero={named(ink.emphasis, names)}
        label={ink.unitNote}
        panels={names.map((name, i) => ({
          domain: [0, Math.max(...values[i])],
          key: name,
          name,
          value: ink.format(sum(values[i])),
        }))}
      >
        {(cell) => (
          <RungBars
            data={cols.map((label, i) => ({
              label,
              value: values[cell.index][i],
            }))}
            emphasis={cell.hero ? undefined : null}
            format={ink.format}
            height={height}
            max={max}
            unit={unit}
            width={cell.width}
          />
        )}
      </Facets>
    );
  }
);
