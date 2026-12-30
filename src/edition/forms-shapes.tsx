import { z } from "zod";

import { DotHeat } from "../charts/basics/dot-heat";
import { NestedTreemap } from "../charts/basics/nested-treemap";
import { RungHistogram } from "../charts/basics/rung-histogram";
import { TickBox } from "../charts/basics/tick-box";
import { counted, mostRungs, scaleUnit, sum } from "./forms-shared";
import { insist, quantity, recipe, unique } from "./recipe";
import { distinct, grid, named, short, table, within } from "./shape";

export const F10 = recipe(
  "Rows `row`, `column`, `value` (nonnegative counts): a complete table of 2–12 rows (up to 10 characters, first two letters distinct when over 6 columns) by 2–24 columns (up to 5); missing is not zero; unitNote gives unit and periods and says dot size runs from the smallest to largest nonzero value, not from zero.",
  table({ column: short.max(5), row: short.max(10), value: quantity }, 4, 288),
  [],
  (rows, ink) => {
    const data = grid(rows);
    within(data.rows.length, 2, 12, "rows");
    within(data.cols.length, 2, 24, "columns");
    insist(
      data.cols.length <= 6 ||
        distinct(data.rows.map((r) => r.slice(0, 2))).length ===
          data.rows.length,
      "Row names are cut to two letters here; make those distinct."
    );
    insist(
      rows.some((d) => d.value > 0),
      "Give at least one value above zero."
    );

    return (
      <DotHeat
        data={{ columns: data.cols, rows: data.rows, values: data.values }}
        format={ink.format}
        height={ink.height}
        labelEvery={data.cols.length > 12 ? 2 : 1}
      />
    );
  }
);

export const F13 = recipe(
  "Rows `parent`, `label`, `value` (positive, additive leaves only, never parent subtotals): 2–3 parents each at least 10% of the total, 4–12 leaves each at least 3%, names up to 14 characters without `/`; unitNote gives the unit; options.emphasis may be `parent/label`.",
  table({ label: short, parent: short, value: z.number().positive() }, 4, 12),
  ["emphasis"],
  (rows, ink) => {
    insist(
      rows.every((d) => !`${d.parent}${d.label}`.includes("/")),
      "Names must not contain a slash."
    );
    const ids = rows.map((d) => `${d.parent}/${d.label}`);
    unique(ids);
    const total = sum(rows.map((d) => d.value));
    insist(
      rows.every((d) => d.value >= total * 0.03),
      "Each leaf must be at least 3% of the total."
    );
    const parents = distinct(rows.map((d) => d.parent));
    within(parents.length, 2, 3, "parents");

    const data = parents.map((name) => {
      const children: { name: string; value: number }[] = [];

      for (const d of rows) {
        if (d.parent === name) {
          children.push({ name: d.label, value: d.value });
        }
      }

      return { children, name };
    });

    insist(
      data.every((g) => sum(g.children.map((c) => c.value)) >= total * 0.1),
      "Each parent must be at least 10% of the total."
    );

    return (
      <NestedTreemap
        data={data}
        format={ink.format}
        height={ink.height}
        highlight={named(ink.emphasis, ids)}
      />
    );
  }
);

export const F14 = recipe(
  "Rows `x0`, `x1`, `count` (whole, nonnegative): 4–12 equal-width contiguous bins in increasing order, zero bins kept; options.unit is records per rung (each nonzero count within 10%, at most 70) and unitNote states it and the measured unit.",
  table(
    { count: z.number().int().nonnegative(), x0: z.number(), x1: z.number() },
    4,
    12
  ),
  ["unit"],
  (rows, ink) => {
    const width = rows[0].x1 - rows[0].x0;
    const slack = width * 1e-6;
    insist(
      width > 0 &&
        rows.every(
          (d, i) =>
            Math.abs(d.x1 - d.x0 - width) <= slack &&
            (i === 0 || Math.abs(d.x0 - rows[i - 1].x1) <= slack)
        ),
      "Bins must be equal, contiguous and increasing."
    );
    const unit = scaleUnit(ink);
    counted(
      rows.map((d) => d.count),
      unit,
      mostRungs(ink.height)
    );
    insist(
      rows.some((d) => d.count > 0),
      "Give at least one count above zero."
    );

    return (
      <RungHistogram
        data={rows}
        format={ink.format}
        height={ink.height}
        marker={null}
        unit={unit}
      />
    );
  }
);

export const F15 = recipe(
  "Rows `label`, `min`, `q1`, `median`, `q3`, `max` (nonnegative, in that order, one measure): 2–5 groups, labels up to 8 characters; whiskers are the full minimum and maximum (no separate outliers) and unitNote says so with the unit; the lowest median is inked.",
  table(
    {
      label: short.max(8),
      max: quantity,
      median: quantity,
      min: quantity,
      q1: quantity,
      q3: quantity,
    },
    2,
    5
  ),
  [],
  (rows, ink) => {
    unique(rows.map((d) => d.label));
    insist(
      rows.every(
        (d) =>
          d.min <= d.q1 && d.q1 <= d.median && d.median <= d.q3 && d.q3 <= d.max
      ),
      "Each summary must run min ≤ q1 ≤ median ≤ q3 ≤ max."
    );
    insist(
      rows.some((d) => d.max > 0),
      "Give at least one value above zero."
    );

    return <TickBox data={rows} format={ink.format} height={ink.height} />;
  }
);
