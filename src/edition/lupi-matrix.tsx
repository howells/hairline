import { z } from "zod";

import { ArcMatrix } from "../charts/lupi/arc-matrix";
import { BrandSpectrum } from "../charts/lupi/brand-spectrum";
import { BubbleAlmanac } from "../charts/lupi/bubble-almanac";
import { DottyMatrix } from "../charts/lupi/dotty-matrix";
import { MatrixHeat } from "../charts/lupi/matrix-heat";
import { ParallelCoordinates } from "../charts/lupi/parallel-coordinates";
import { insist, periods, quantity, recipe, unique } from "./recipe";
import { distinct, grid, named, required, short, table, within } from "./shape";

const cell = { column: short, row: short, value: quantity };

export const L4 = recipe(
  "Rows `row`, `column`, `value`: one positive value in one unit for every pair of 2–6 rows and 2–8 columns, in display order; bubble area is the value, so say the unit in unitNote.",
  table({ ...cell, value: z.number().positive() }, 4, 48),
  [],
  (rows, ink) => {
    const data = grid(rows);
    within(data.rows.length, 2, 6, "rows");
    within(data.cols.length, 2, 8, "columns");

    return (
      <ArcMatrix
        data={data}
        format={ink.format}
        glyphKey={false}
        height={ink.height}
        top={1}
      />
    );
  }
);

export const L7 = recipe(
  "Rows `row` (axis), `left`, `right` (its two poles), `column` (subject), `value` (0 at left to 1 at right): every one of 2–4 subjects on each of 2–4 axes, with options.emphasis naming the focal subject.",
  table({ ...cell, left: short, right: short, value: quantity.max(1) }, 4, 16),
  ["emphasis"],
  (rows, ink) => {
    const matrix = grid(rows);
    within(matrix.rows.length, 2, 4, "axes");
    within(matrix.cols.length, 2, 4, "subjects");

    const us = required(
      named(ink.emphasis, matrix.cols),
      "the focal subject in options.emphasis"
    );

    const focal = matrix.cols.indexOf(us);

    const data = matrix.rows.map((name, r) => {
      const own = rows.filter((d) => d.row === name);
      const [first] = own;
      insist(
        first !== undefined &&
          own.every((d) => d.left === first.left && d.right === first.right),
        "Keep the same two poles on every row of an axis."
      );

      return {
        label: name,
        left: first?.left ?? "",
        others: matrix.values[r].filter((_, c) => c !== focal),
        right: first?.right ?? "",
        us: matrix.values[r][focal],
      };
    });

    unique(data.map((d) => d.left));

    return (
      <BrandSpectrum
        competitors={matrix.cols.filter((c) => c !== us)}
        data={data}
        us={us}
      />
    );
  }
);

export const L8 = recipe(
  "Rows `row` (plane), `column` (cell name), `value` (nonnegative, one unit): 2–4 planes each holding the same 4, 9, 16, 25 or 36 cells in order; options.yLabel names the unit of the value.",
  table(cell, 8, 144),
  ["yLabel"],
  (rows, ink) => {
    const matrix = grid(rows);
    within(matrix.rows.length, 2, 4, "planes");
    insist(
      [4, 9, 16, 25, 36].includes(matrix.cols.length),
      "Give 4, 9, 16, 25 or 36 cells per plane."
    );
    insist(
      rows.some((d) => d.value > 0),
      "At least one value must be positive."
    );

    return (
      <DottyMatrix
        cellLabel={(k) => matrix.cols[k]}
        data={matrix.rows.map((name, r) => ({
          label: name,
          values: matrix.values[r],
        }))}
        format={ink.format}
        height={Math.max(ink.height - 30, matrix.rows.length * 190 + 60)}
        noun={required(ink.yLabel, "the unit in options.yLabel")}
      />
    );
  }
);

export const L9 = recipe(
  "Rows `category`, `year` (whole, consecutive), `value` (positive, circle area), `core` (positive, dark centre), `flag` (0 or 1): 2–5 categories over 2–8 years; options.labels names value then core, options.yLabel says what flag 1 means, and unitNote gives both units.",
  table(
    {
      category: short,
      core: z.number().positive(),
      flag: z.literal([0, 1]),
      value: z.number().positive(),
      year: z.number().int().min(1000).max(3000),
    },
    4,
    40
  ),
  ["labels", "yLabel"],
  (rows, ink) => {
    within(distinct(rows.map((d) => d.category)).length, 2, 5, "categories");
    const years = distinct(rows.map((d) => d.year)).toSorted((a, b) => a - b);
    within(years.length, 2, 8, "years");
    insist(
      (years.at(-1) ?? 0) - (years[0] ?? 0) === years.length - 1,
      "Years must be consecutive."
    );
    unique(rows.map((d) => JSON.stringify([d.category, d.year])));
    const [noun, coreName] = periods(ink);

    const flagLabel = rows.some((d) => d.flag === 1)
      ? required(ink.yLabel, "the flag's meaning in options.yLabel")
      : undefined;

    return (
      <BubbleAlmanac
        coreName={coreName}
        data={rows.map((d) => ({ ...d, flag: d.flag === 1 }))}
        flagLabel={flagLabel}
        format={ink.format}
        glyphKey={false}
        height={ink.height}
        noun={noun}
      />
    );
  }
);

export const L16 = recipe(
  "Rows `row`, `column`, `value` (nonnegative, or null for no reading): a complete 2–8 by 2–8 grid whose largest value is at least 5; options.labels names the row axis then the column axis; a symmetric grid needs matching names and a null diagonal.",
  table({ ...cell, value: quantity.nullable() }, 4, 64),
  ["labels"],
  (rows, ink) => {
    const data = grid(rows);
    within(data.rows.length, 2, 8, "rows");
    within(data.cols.length, 2, 8, "columns");
    insist(
      rows.some((d) => d.value !== null && d.value >= 5),
      "The largest value must be at least 5; use counts or percentages."
    );

    // The chart draws equal mirrored cells as a triangle without its diagonal.
    const symmetric =
      data.rows.length === data.cols.length &&
      rows.every((d) => {
        const r = data.rows.indexOf(d.row);
        const c = data.cols.indexOf(d.column);

        return data.values[c][r] === d.value;
      });

    insist(
      !symmetric ||
        (JSON.stringify(data.rows) === JSON.stringify(data.cols) &&
          !data.values.some((row, i) => row[i] !== null)),
      "A symmetric grid needs matching row and column names and a null diagonal."
    );

    return (
      <MatrixHeat
        axes={periods(ink)}
        data={data}
        format={ink.format}
        title="Matrix of values"
      />
    );
  }
);

export const L20 = recipe(
  "Rows `row` (observation), `column` (measure), `value`: every one of 3–12 observations on each of 3–5 measures, each measure varying and keeping one unit named in unitNote; options.emphasis picks the inked observation.",
  table({ ...cell, value: z.number() }, 9, 60),
  ["emphasis"],
  (rows, ink) => {
    const matrix = grid(rows);
    within(matrix.rows.length, 3, 12, "observations");
    within(matrix.cols.length, 3, 5, "measures");

    const axes = matrix.cols.map((key, c) => {
      const values = matrix.values.map((row) => row[c]);

      const domain: [number, number] = [
        Math.min(...values),
        Math.max(...values),
      ];

      insist(domain[0] < domain[1], `The measure ${key} never varies.`);

      return { domain, key, label: key };
    });

    return (
      <ParallelCoordinates
        data={{
          axes,
          rows: matrix.rows.map((name, r) => ({
            name,
            values: Object.fromEntries(
              matrix.cols.map((key, c) => [key, matrix.values[r][c]])
            ),
          })),
        }}
        format={ink.format}
        height={ink.height}
        highlight={named(ink.emphasis, matrix.rows)}
      />
    );
  }
);
