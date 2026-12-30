import { ArrowPlot } from "../charts/forms/arrow-plot";
import { Bullet } from "../charts/forms/bullet";
import { Pyramid } from "../charts/forms/pyramid";
import { amount, sideNames } from "./original-shared";
import { insist, recipe, unique } from "./recipe";
import { table, short } from "./shape";

export const O11 = recipe(
  "Rows `label`, `before`, `after` (nonnegative, one unit and basis): 2–8 matched items in display order; options.labels names the two periods and options.yLabel may give the unit of a change, such as pt.",
  table({ after: amount, before: amount, label: short }, 2, 8),
  ["labels", "yLabel"],
  (rows, ink) => {
    unique(rows.map((d) => d.label));
    insist(
      rows.some((d) => d.before > 0 || d.after > 0),
      "At least one value must be positive."
    );

    return (
      <ArrowPlot
        data={rows}
        format={ink.format}
        periods={sideNames(ink)}
        unit={ink.yLabel}
      />
    );
  }
);

export const O12 = recipe(
  "Rows `label`, `value`, `target`, `low`, `middle`, `high`, `unit` (or null): 1–6 measures where higher is better, amounts nonnegative, target positive, and 0 < low < middle < high as the sourced ends of the poor, fair and good bands.",
  table(
    {
      high: amount.positive(),
      label: short,
      low: amount.positive(),
      middle: amount.positive(),
      target: amount.positive(),
      unit: short.nullable(),
      value: amount,
    },
    1,
    6
  ),
  [],
  (rows, ink) => {
    unique(rows.map((d) => d.label));

    return (
      <Bullet
        data={rows.map((d) => {
          insist(
            d.low < d.middle && d.middle < d.high,
            `Give ${d.label} rising low, middle and high bands.`
          );

          return {
            label: d.label,
            ranges: [d.low, d.middle, d.high],
            target: d.target,
            unit: d.unit ?? undefined,
            value: d.value,
          };
        })}
        format={ink.format}
      />
    );
  }
);

export const O13 = recipe(
  "Rows `label` (ordered band), `left`, `right` (nonnegative): 3–12 bands top to bottom, both sides in the same measure, both counts or both shares of their own totals; options.labels names left then right.",
  table({ label: short, left: amount, right: amount }, 3, 12),
  ["labels"],
  (rows, ink) => {
    unique(rows.map((d) => d.label));
    insist(
      rows.some((d) => d.left > 0) && rows.some((d) => d.right > 0),
      "Each side needs a positive value."
    );

    return <Pyramid data={rows} format={ink.format} sides={sideNames(ink)} />;
  }
);
