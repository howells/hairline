// Gallery G3-G23 and B1-B5 as recipes over flat SQL rows.
import { z } from "zod";

import { BarRace } from "../charts/glance/bar-race";
import { BigSlice } from "../charts/glance/big-slice";
import { ChunkyBars } from "../charts/glance/chunky-bars";
import { DivergingBar } from "../charts/glance/diverging-bar";
import { DotWaffle } from "../charts/glance/dot-waffle";
import { DrawIn } from "../charts/glance/draw-in";
import { DynamicStream } from "../charts/glance/dynamic-stream";
import { JitterStrip } from "../charts/glance/jitter-strip";
import { MatrixHeatGlance } from "../charts/glance/matrix-heat-glance";
import { PictorialBar } from "../charts/glance/pictorial-bar";
import { RainfallDualArea } from "../charts/glance/rainfall-dual-area";
import { RankStrip } from "../charts/glance/rank-strip";
import { ScatterMorph } from "../charts/glance/scatter-morph";
import { SingleAxis } from "../charts/glance/single-axis";
import { StaggerWave } from "../charts/glance/stagger-wave";
import { Violin } from "../charts/glance/violin";
import { networks } from "./glance-network";
import { day, insist, quantity, recipe, unique } from "./recipe";
import type { Recipe } from "./recipe";
import {
  cells,
  consecutiveDays,
  dated,
  emphasisIn,
  evenlySpaced,
  grid,
  increasing,
  pair,
  parts,
  table,
  short,
  wholeOf,
  within,
} from "./shape";

const positive = z.number().positive();

export const glance = {
  ...networks,
  G10: recipe(
    "Rows: label (up to 14), value (signed change against one reference). 3-10 rows with both gains and losses, in display order. options.emphasis: label to ink.",
    table({ label: short, value: z.number() }, 3, 10),
    ["emphasis"],
    (rows, ink) => {
      const names = rows.map((r) => r.label);
      unique(names);
      insist(
        rows.some((r) => r.value > 0) && rows.some((r) => r.value < 0),
        "A diverging chart needs both a gain and a loss."
      );

      return (
        <DivergingBar
          data={rows}
          format={ink.format}
          height={ink.height}
          highlight={emphasisIn(names, ink)}
        />
      );
    }
  ),
  G12: recipe(
    "Rows: date (YYYY-MM-DD, consecutive days, ascending), value (signed, one unit). 7-45 rows. options.emphasis: date to ink (default highest).",
    dated(7, 45),
    ["emphasis"],
    (rows, ink) => {
      const dates = rows.map((r) => r.date);
      consecutiveDays(dates);

      return (
        <StaggerWave
          data={rows.map((r) => ({ date: new Date(r.date), value: r.value }))}
          format={ink.format}
          height={ink.height}
          highlight={emphasisIn(dates, ink)}
        />
      );
    }
  ),
  G13: recipe(
    "Rows: label (up to 14), share (positive part of one whole), value (positive intensity, drives radius). 2-6 rows, each at least 4% of the whole. options.unit: the whole the shares add to. options.emphasis: label to ink.",
    table({ label: short, share: positive, value: positive }, 2, 6),
    ["emphasis", "unit"],
    (rows, ink) => {
      const names = rows.map((r) => r.label);
      unique(names);
      wholeOf(
        rows.map((r) => r.share),
        ink
      );
      insist(
        rows.every((r) => r.share >= (ink.unit ?? 0) * 0.04),
        "A slice under 4% cannot be read; group it."
      );

      return (
        <BigSlice
          rings={[Math.max(...rows.map((r) => r.value))]}
          data={rows.map((r) => ({
            intensity: r.value,
            label: r.label,
            share: r.share,
          }))}
          format={ink.format}
          height={ink.height}
          highlight={emphasisIn(names, ink)}
        />
      );
    }
  ),
  G14: recipe(
    "Rows: row (place, up to 14), column (hour or slot; keep under 5 characters), value (positive). Complete table, 2-8 rows by 4-24 columns in order. options.emphasis: row to ink.",
    cells(192),
    ["emphasis"],
    (rows, ink) => {
      const t = grid(rows);
      within(t.rows.length, 2, 8, "rows");
      within(t.cols.length, 4, 24, "columns");
      insist(
        rows.every((r) => r.value > 0),
        "Values must be positive: zero and missing draw alike."
      );

      return (
        <SingleAxis
          columns={t.cols}
          ticks={t.cols.length <= 8 ? t.cols.map((_, i) => i) : undefined}
          data={t.rows.map((label, i) => ({ label, values: t.values[i] }))}
          format={ink.format}
          height={ink.height}
          highlight={emphasisIn(t.rows, ink)}
        />
      );
    }
  ),
  G15: recipe(
    "Rows: label (group, up to 14), value (offset from the anchor, zero or more), name (record name or null). 1-5 groups of 3-120 records. options.yLabel: axis caption naming unit and anchor. options.emphasis: record name to ink.",
    table({ label: short, name: short.nullable(), value: quantity }, 3, 600),
    ["emphasis", "yLabel"],
    (rows, ink) => {
      const groups = [...new Set(rows.map((r) => r.label))];
      within(groups.length, 1, 5, "groups");

      const data = groups.map((label) => {
        const own = rows.filter((r) => r.label === label);
        within(own.length, 3, 120, `records in ${label}`);

        return {
          label,
          names: own.map((r) => r.name ?? "this record"),
          values: own.map((r) => r.value),
        };
      });

      insist(
        rows.some((r) => r.value > 0),
        "Offsets are all zero."
      );
      emphasisIn(
        rows.flatMap((r) => (r.name === null ? [] : [r.name])),
        ink
      );
      insist(ink.yLabel !== undefined, "Name the axis in options.yLabel.");

      return (
        <JitterStrip
          axisLabel={ink.yLabel}
          data={data}
          format={ink.format}
          height={ink.height}
          hero={ink.emphasis === undefined ? undefined : [ink.emphasis]}
        />
      );
    }
  ),
  G16: recipe(
    "Rows: row (competitor, up to 14), column (period, in time order), value (zero or more, one unit). Complete table, 2-8 competitors by 2-20 periods. In a still picture only the last ranking is shown. Never use this for overtaking. options.emphasis: competitor to ink.",
    cells(160),
    ["emphasis"],
    (rows, ink) => {
      const t = grid(rows);
      within(t.rows.length, 2, 8, "competitors");
      within(t.cols.length, 2, 20, "periods");
      insist(
        t.values.some((series) => series[t.cols.length - 1] > 0),
        "Every value in the printed ranking is zero."
      );
      const i = emphasisIn(t.rows, ink);

      return (
        <BarRace
          data={{
            periods: t.cols,
            series: t.rows.map((label, k) => ({ label, values: t.values[k] })),
          }}
          format={ink.format}
          height={ink.height}
          highlight={i === undefined ? undefined : t.rows[i]}
        />
      );
    }
  ),
  G17: recipe(
    "Rows: date (YYYY-MM-DD, evenly spaced, ascending), value (measured). 10-60 rows: the whole window, ending at the latest reading.",
    dated(10, 60),
    [],
    (rows, ink) => {
      evenlySpaced(rows.map((r) => r.date));
      const values = rows.map((r) => r.value);
      const lo = Math.min(0, ...values);
      const hi = Math.max(0, ...values);
      insist(hi > lo, "Every value is zero.");

      return (
        <DynamicStream
          domain={[lo, hi]}
          feed={(step) =>
            values[Math.max(0, Math.min(values.length - 1, step))]
          }
          format={ink.format}
          height={ink.height}
          window={values.length}
        />
      );
    }
  ),
  G18: recipe(
    "Rows: date (YYYY-MM-DD, ascending), value (running total, never falling). 5-400 rows. options.yLabel: short caption for the total.",
    table({ date: day, value: quantity }, 5, 400),
    ["yLabel"],
    (rows, ink) => {
      increasing(rows.map((r) => r.date));
      insist(
        rows.every((r, i) => i === 0 || r.value >= rows[i - 1].value) &&
          (rows.at(-1)?.value ?? 0) > 0,
        "A running total cannot fall and must end above zero."
      );

      return (
        <DrawIn
          caption={ink.yLabel}
          data={rows.map((r) => ({ date: new Date(r.date), value: r.value }))}
          format={ink.format}
          height={ink.height}
        />
      );
    }
  ),
  G19: recipe(
    "Rows: label (group, up to 14), value (one raw sample, zero or more). 2-4 groups, each 10-500 samples with at least 3 different values. options.emphasis: group to ink.",
    table({ label: short, value: quantity }, 20, 2000),
    ["emphasis"],
    (rows, ink) => {
      const groups = [...new Set(rows.map((r) => r.label))];
      within(groups.length, 2, 4, "groups");

      const data = groups.map((label) => {
        const values = rows.flatMap((r) =>
          r.label === label ? [r.value] : []
        );

        within(values.length, 10, 500, `samples in ${label}`);
        insist(
          new Set(values).size >= 3,
          `${label} needs at least 3 different values for a density.`
        );

        return { label, values };
      });

      return (
        <Violin
          data={data}
          format={ink.format}
          height={ink.height}
          highlight={emphasisIn(groups, ink)}
        />
      );
    }
  ),
  G20: recipe(
    "Rows: row (up to 14), column (up to 14), value (zero or more, one rate). Complete table, 2-8 rows by 2-5 columns. The highest cell is inked.",
    cells(40),
    [],
    (rows, ink) => {
      const t = grid(rows);
      within(t.rows.length, 2, 8, "rows");
      within(t.cols.length, 2, 5, "columns");
      insist(
        rows.some((r) => r.value > 0),
        "Every value is zero."
      );

      return (
        <MatrixHeatGlance
          data={{ columns: t.cols, rows: t.rows, values: t.values }}
          format={ink.format}
        />
      );
    }
  ),
  G21: recipe(
    "Rows: row (competitor, up to 14), column (period, in order), value (rank, 1 is best; ties allowed). Complete table, 2-8 competitors by 2-5 periods. options.unit: field size when ranks exceed the competitor count. options.emphasis: competitor to ink.",
    cells(40),
    ["emphasis", "unit"],
    (rows, ink) => {
      const t = grid(rows);
      within(t.rows.length, 2, 8, "competitors");
      within(t.cols.length, 2, 5, "periods");
      const outOf = ink.unit ?? t.rows.length;
      insist(
        rows.every(
          (r) => Number.isInteger(r.value) && r.value >= 1 && r.value <= outOf
        ),
        "Ranks are whole numbers from 1 to the field size (options.unit)."
      );
      const i = emphasisIn(t.rows, ink);

      return (
        <RankStrip
          data={{
            outOf,
            periods: t.cols,
            series: t.rows.map((label, k) => ({ label, ranks: t.values[k] })),
          }}
          highlight={i === undefined ? undefined : t.rows[i]}
        />
      );
    }
  ),
  G3: recipe(
    "Rows: label (up to 14, shorter is better), value (zero or more, one unit), in display order. 2-6 rows. options.emphasis: label to ink.",
    parts(2, 6),
    ["emphasis"],
    (rows, ink) => {
      const names = rows.map((r) => r.label);
      unique(names);
      insist(
        rows.some((r) => r.value > 0),
        "Every value is zero."
      );

      return (
        <ChunkyBars
          data={rows}
          format={ink.format}
          height={ink.height}
          highlight={emphasisIn(names, ink)}
        />
      );
    }
  ),
  G4: recipe(
    "Rows: label (up to 14), value (exclusive part). 2-5 rows, each at least 1% of the whole. options.unit: the whole the parts add to. options.emphasis: label to ink.",
    parts(2, 5),
    ["emphasis", "unit"],
    (rows, ink) => {
      const names = rows.map((r) => r.label);
      unique(names);
      wholeOf(
        rows.map((r) => r.value),
        ink
      );
      insist(
        rows.every((r) => r.value >= (ink.unit ?? 0) * 0.01),
        "A part under 1% gets no square; group it."
      );

      return (
        <DotWaffle
          data={rows}
          format={ink.format}
          height={ink.height}
          highlight={emphasisIn(names, ink)}
        />
      );
    }
  ),
  G5: recipe(
    "Rows: label (up to 14), value (zero or more). 2-6 rows. options.unit: amount one page glyph stands for; the largest row takes at most 30 glyphs. options.emphasis: label to ink.",
    parts(2, 6),
    ["emphasis", "unit"],
    (rows, ink) => {
      const names = rows.map((r) => r.label);
      unique(names);
      const max = Math.max(...rows.map((r) => r.value));
      insist(
        ink.unit !== undefined &&
          ink.unit > 0 &&
          max > 0 &&
          max / ink.unit <= 30,
        "Set options.unit so the largest row takes 1 to 30 glyphs."
      );

      return (
        <PictorialBar
          data={rows}
          format={ink.format}
          height={ink.height}
          highlight={emphasisIn(names, ink)}
          unit={ink.unit}
        />
      );
    }
  ),
  G8: recipe(
    "Rows: date (YYYY-MM-DD, consecutive days), input (zero or more, hangs from top), output (zero or more, rises). 14-92 rows. options.labels: [input name, output name]; options.unitNote names both units.",
    table({ date: day, input: quantity, output: quantity }, 14, 92),
    ["labels"],
    (rows, ink) => {
      consecutiveDays(rows.map((r) => r.date));
      insist(
        rows.some((r) => r.input > 0) && rows.some((r) => r.output > 0),
        "Both measures need a value above zero."
      );
      const [inputName, outputName] = pair(ink, "the input and output");

      return (
        <RainfallDualArea
          data={rows.map((r) => ({
            date: new Date(r.date),
            input: r.input,
            output: r.output,
          }))}
          formatInput={ink.format}
          formatOutput={ink.format}
          height={ink.height}
          inputName={inputName}
          outputName={outputName}
        />
      );
    }
  ),
  G9: recipe(
    "Rows: label (up to 14), x, y (zero or more coordinates), value (positive additive size). 3-8 rows. options.labels: [x axis name, y axis name].",
    table({ label: short, value: positive, x: quantity, y: quantity }, 3, 8),
    ["labels"],
    (rows, ink) => {
      unique(rows.map((r) => r.label));
      const [xLabel, yLabel] = pair(ink, "the x and y axes");

      return (
        <ScatterMorph
          data={rows}
          format={ink.format}
          height={ink.height}
          xLabel={xLabel}
          yLabel={yLabel}
        />
      );
    }
  ),
} satisfies Record<string, Recipe>;
