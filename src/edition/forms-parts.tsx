import { z } from "zod";

import { PairedRungs } from "../charts/basics/paired-rungs";
import { RungWaterfall } from "../charts/basics/rung-waterfall";
import { StackedRungs } from "../charts/basics/stacked-rungs";
import { TickDonut } from "../charts/basics/tick-donut";
import { TickGauge } from "../charts/basics/tick-gauge";
import { counted, faithful, mostRungs, scaleUnit, sum } from "./forms-shared";
import {
  InvalidDrawingError,
  insist,
  periods,
  quantity,
  recipe,
  unique,
} from "./recipe";
import { distinct, grid, named, short, table, within } from "./shape";

const at = (names: string[], emphasis: string | undefined) =>
  emphasis === undefined
    ? undefined
    : names.indexOf(named(emphasis, names) ?? "");

export const F4 = recipe(
  "Rows `label`, `value` (positive parts of one whole, one unit): 2–6 exclusive parts, each at least 5% of the total, labels up to 12 characters; unitNote says one tick is 1% (percentages are rounded); options.emphasis may name a label.",
  table({ label: short.max(12), value: z.number().positive() }, 2, 6),
  ["emphasis"],
  (rows, ink) => {
    const names = rows.map((d) => d.label);
    unique(names);
    const total = sum(rows.map((d) => d.value));
    insist(
      rows.every((d) => d.value >= total * 0.05),
      "Each part must be at least 5% of the total."
    );

    return (
      <TickDonut
        data={rows}
        format={ink.format}
        height={ink.height - 44}
        highlight={at(names, ink.emphasis)}
      />
    );
  }
);

export const F6 = recipe(
  "Rows `label`, `before`, `after` (nonnegative, one unit): 2–6 categories, labels up to 10 characters; options.labels names the earlier then later period (up to 10 characters), options.unit is the amount per rung (each value within 10% of a whole count, at most 70; changes must change the count) and unitNote states it; options.emphasis may name a label.",
  table({ after: quantity, before: quantity, label: short.max(10) }, 2, 6),
  ["emphasis", "labels", "unit"],
  (rows, ink) => {
    const names = rows.map((d) => d.label);
    unique(names);
    const names2 = periods(ink);
    insist(
      names2.every((n) => n.length <= 10),
      "Keep period names to 10 characters."
    );
    const unit = scaleUnit(ink);
    const values = rows.flatMap((d) => [d.before, d.after]);
    counted(values, unit, mostRungs(ink.height));
    insist(
      values.some((v) => v > 0),
      "Give at least one value above zero."
    );

    return (
      <PairedRungs
        data={rows.map((d) => ({
          current: d.after,
          label: d.label,
          previous: d.before,
        }))}
        format={ink.format}
        height={ink.height}
        highlight={at(names, ink.emphasis)}
        periods={names2}
        unit={unit}
      />
    );
  }
);

export const F7 = recipe(
  "Rows `label`, `series`, `value` (nonnegative, additive): a complete table of 2–4 labels (up to 10 characters) by 2–3 series (up to 8, first row order is bottom up); options.unit is the amount per rung (each nonzero part at least 2 rungs and within 10%, at most 70 slots a stack) and unitNote states it; options.emphasis may name a label.",
  table({ label: short.max(10), series: short.max(8), value: quantity }, 4, 12),
  ["emphasis", "unit"],
  (rows, ink) => {
    const {
      cols,
      rows: names,
      values,
    } = grid(
      rows.map((d) => ({ column: d.series, row: d.label, value: d.value }))
    );

    within(names.length, 2, 4, "labels");
    within(cols.length, 2, 3, "series");
    const unit = scaleUnit(ink);
    const most = mostRungs(ink.height);
    counted(values.flat(), unit, most);
    counted(values.map(sum), unit, most);
    insist(
      rows.some((d) => d.value > 0),
      "Give at least one value above zero."
    );

    for (const parts of values) {
      const rungs = parts.map((v) => Math.round(v / unit));
      insist(
        rungs.every((n) => n === 0 || n >= 2),
        "Each nonzero part needs at least 2 rungs to carry its label."
      );
      insist(
        Math.abs(sum(rungs) - sum(parts) / unit) <= 0.5 + 1e-9,
        "Rounded parts do not add to their total; choose another unit."
      );
      insist(
        sum(rungs) + parts.length - 1 <= most,
        `A stack may take at most ${most} rung slots; raise options.unit.`
      );
    }

    return (
      <StackedRungs
        data={names.map((label, i) => ({ label, parts: values[i] }))}
        format={ink.format}
        height={ink.height}
        highlight={at(names, ink.emphasis)}
        series={cols}
        unit={unit}
      />
    );
  }
);

export const F9 = recipe(
  "Rows `label`, `value` (signed step, or a total's level; null allowed on later totals), `total` (0 or 1), in order: 3–6 rows, labels up to 7 characters; a given later total must reconcile and no running level may go below zero; options.unit is the amount per rung (each step within 10%, levels at most 70) and unitNote states it; options.emphasis may name a label.",
  table(
    {
      label: short.max(7),
      total: z.literal([0, 1]),
      value: z.number().nullable(),
    },
    3,
    6
  ),
  ["emphasis", "unit"],
  (rows, ink) => {
    const names = rows.map((d) => d.label);
    unique(names);
    const unit = scaleUnit(ink);
    const most = mostRungs(ink.height);
    const slack = unit * 1e-6;
    let level = 0;

    for (const [i, row] of rows.entries()) {
      const from = level;

      if (row.total === 0) {
        if (row.value === null) {
          throw new InvalidDrawingError(`Step "${row.label}" needs a value.`);
        }

        level += row.value;
        faithful(
          Math.abs(Math.round(level / unit) - Math.round(from / unit)),
          row.value,
          unit,
          most
        );
      } else if (i === 0) {
        if (row.value === null) {
          throw new InvalidDrawingError("An opening total needs a value.");
        }

        level = row.value;
      } else {
        insist(
          row.value === null || Math.abs(row.value - level) <= slack,
          `Total "${row.label}" does not equal the running level.`
        );
      }

      insist(level >= -slack, "The running level must not go below zero.");
      counted([Math.max(0, level)], unit, most);
    }

    return (
      <RungWaterfall
        data={rows.map((d) => ({
          label: d.label,
          total: d.total === 1,
          value: d.value ?? undefined,
        }))}
        format={ink.format}
        height={ink.height}
        highlight={at(names, ink.emphasis)}
        unit={unit}
      />
    );
  }
);

export const F11 = recipe(
  "Exactly one row `value`, `target` (same unit and period; 0 to target, target positive): a share that would round to a false 0% or 100% is rejected; unitNote names the measure and says one tick is 1% of target; options.labels may name the achieved then remaining parts (up to 12 characters).",
  table({ target: z.number().positive(), value: quantity }, 1, 1),
  ["labels"],
  (rows, ink) => {
    const [data] = rows;
    const share = data.value / data.target;
    insist(share <= 1, "The value must not exceed the target.");
    insist(
      (share === 0 || share >= 0.005) && (share === 1 || share < 0.995),
      "This share would round to a false 0% or 100%."
    );
    const names = ink.labels === undefined ? undefined : periods(ink);
    insist(
      distinct(names ?? []).every((n) => n.trim() !== "" && n.length <= 12),
      "Keep part names to 12 characters."
    );

    return (
      <TickGauge
        data={data}
        format={ink.format}
        height={ink.height}
        labels={names && { done: names[0], left: names[1] }}
      />
    );
  }
);
