import { scaleLinear } from "d3-scale";
import { z } from "zod";

import { highestIndex } from "../charts/board/extremes";
import { HBars } from "../charts/board/h-bars";
import { MonthlyBars } from "../charts/board/monthly-bars";
import type { Stack } from "../charts/board/monthly-bars";
import { nameWidth } from "../charts/board/room";
import { StackedArea } from "../charts/board/stacked-area";
import type { Layer } from "../charts/board/stacked-area";
import { sansWidth } from "../charts/util";
import {
  axis,
  dated,
  monthly,
  multi,
  name,
  pivot,
  plate,
  restAt,
  signed,
  timeline,
} from "./board-data";
import { day, insist, unique } from "./recipe";
import type { Ink } from "./recipe";

const TONES: Stack["tone"][] = ["s1", "s2", "s3", "s4"];

const ENGRAVINGS: Omit<Layer, "label" | "values">[] = [
  { fill: "var(--hl-area1)", stroke: "var(--hl-l4)", texture: "hatch" },
  { fill: "var(--hl-area2)", stroke: "var(--hl-l4)", texture: "upright" },
  { fill: "var(--hl-area2)", stroke: "var(--hl-l4)", texture: "stipple" },
  { fill: "var(--hl-area3)", stroke: "var(--hl-ink)", texture: "rules" },
];

const totals = (series: { values: number[] }[]) =>
  series[0].values.map((_, i) =>
    series.reduce((sum, s) => sum + s.values[i], 0)
  );

/** Stacked monthly columns under a legend. */
const stacked = (rows: z.infer<typeof multi>[], ink: Ink, share: boolean) => {
  const { dates, series } = pivot(rows, { max: 4, min: 2 });
  insist(dates.length >= 3 && dates.length <= 24, "Give 3 to 24 months.");
  const sums = totals(series);
  insist(
    !share || sums.every((sum) => Math.abs(sum - 100) <= 1),
    "Each month's shares must add to 100."
  );

  return (
    <MonthlyBars
      format={ink.format}
      height={300}
      label={ink.unitNote}
      months={monthly(dates)}
      readout="legend"
      rest={dates.length - 1}
      stacks={series.map((s, i) => ({
        label: s.name,
        tone: TONES[i],
        values: s.values,
      }))}
      y={{
        ...(share
          ? { domain: [0, 100], ticks: [0, 20, 40, 60, 80, 100] }
          : axis(sums)),
        format: ink.format,
      }}
    />
  );
};

const percent = z.number().min(0).max(100);

export const bars = {
  D13: plate(
    "Rows date, value, target: 3 to 24 consecutive months dated on the first, with percentages 0 to 100 and one target repeated; the part over target is inked. options.emphasis is the month to read out (default the highest).",
    z.strictObject({ date: day, target: percent, value: percent }),
    { max: 24, min: 3, takes: ["emphasis"] },
    (rows, ink) => {
      const dates = rows.map((r) => r.date);
      const values = rows.map((r) => r.value);
      const [{ target }] = rows;
      insist(
        rows.every((r) => r.target === target),
        "Repeat one target on every row."
      );

      return (
        <MonthlyBars
          format={ink.format}
          height={320}
          label={ink.unitNote}
          months={monthly(dates)}
          plan={{ label: "Target", value: target }}
          readout="value"
          rest={restAt(dates, ink, highestIndex(values))}
          stacks={[{ tone: "s1", values }]}
          y={{
            ...axis([...values, target]),
            format: ink.format,
            side: "left",
          }}
        />
      );
    }
  ),
  D14: plate(
    "Rows date, series, value: 2 to 4 shares (names up to 14 characters) adding to 100 in each of 3 to 24 consecutive months dated on the first, ordered by date.",
    multi,
    { max: 96, min: 6 },
    (rows, ink) => stacked(rows, ink, true)
  ),
  D2: plate(
    "Rows date, series, value: 2 to 4 nonnegative additive series (names up to 14 characters), bottom layer first, every date in each, ordered by date over 31+ days.",
    multi,
    { max: 1600, min: 4 },
    (rows, ink) => {
      const { dates, series } = pivot(rows, { max: 4, min: 2 });

      return (
        <StackedArea
          dates={timeline(dates)}
          format={ink.format}
          height={300}
          label={ink.unitNote}
          layers={series.map((s, i) => ({
            ...ENGRAVINGS[i],
            label: s.name,
            values: s.values,
          }))}
          y={{ ...axis(totals(series)), format: ink.format }}
        />
      );
    }
  ),
  D4: plate(
    "Rows date, series, value: 2 to 4 nonnegative additive series (names up to 14 characters) in each of 3 to 24 consecutive months dated on the first, ordered by date.",
    multi,
    { max: 96, min: 6 },
    (rows, ink) => stacked(rows, ink, false)
  ),
  D5: plate(
    "Rows date, value: signed monthly change for 3 to 24 consecutive months dated on the first; options.emphasis is the month to read out (default the biggest move).",
    dated,
    { max: 24, min: 3, takes: ["emphasis"] },
    (rows, ink) => {
      const dates = rows.map((r) => r.date);
      const values = rows.map((r) => r.value);
      const format = signed(ink);

      return (
        <MonthlyBars
          diverging
          format={format}
          height={320}
          label={ink.unitNote}
          months={monthly(dates)}
          readout="value"
          rest={restAt(dates, ink, highestIndex(values.map(Math.abs)))}
          stacks={[{ tone: "s1", values }]}
          y={{ ...axis(values), format, side: "right" }}
        />
      );
    }
  ),
  D6: plate(
    "Rows label, value: 2 to 9 distinct labels (up to 14 characters) with nonnegative values, ordered largest first.",
    z.strictObject({ label: name(14), value: z.number().nonnegative() }),
    { max: 9, min: 2 },
    (rows, ink) => {
      unique(rows.map((r) => r.label));
      insist(
        rows.every((r, i) => i === 0 || r.value <= rows[i - 1].value),
        "Order rows largest first."
      );
      const [{ value: top }] = rows;
      insist(top > 0, "Give at least one value above zero.");
      // Stretch the scale so the longest bar leaves room for its value.
      const plot = 310 - nameWidth(rows.map((r) => r.label));

      const room =
        14 + Math.max(...rows.map((r) => sansWidth(ink.format(r.value), 12)));

      insist(plot - room >= 60, "Use shorter labels or a compact format.");

      const scale = scaleLinear()
        .domain([0, (top * plot) / (plot - room)])
        .nice(4);

      return (
        <HBars
          format={ink.format}
          height={Math.min(340, 30 + rows.length * 36)}
          label={ink.unitNote}
          rows={rows.map((r) => ({ name: r.label, value: r.value }))}
          ticks={scale.ticks(4)}
        />
      );
    }
  ),
};
