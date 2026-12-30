// Reference values, ranges and group membership are query results, just like
// the marks. The desk cannot insert a target or invent a forecast in options.
import { z } from "zod";

import { insist } from "../../../src/edition/recipe";
import type { Row } from "./datasets";

const constant = (rows: Row[], key: string) => {
  const value = z
    .number({ error: `Give the numeric ${key} from the query.` })
    .parse(rows[0][key]);

  insist(
    rows.every((row) => row[key] === value),
    `Repeat the same ${key} on every row.`
  );

  return value;
};

const forecast = (rows: Row[]) => {
  const start = rows.findIndex((row) => row.low !== null);

  insist(
    start > 0 && start < rows.length - 1,
    "Follow the observed days with at least two forecast days."
  );
  insist(
    rows.slice(0, start).every((r) => r.high === null && r.coverage === null),
    "Observed days have NULL bounds and coverage."
  );

  const future = rows.slice(start);
  const coverage = constant(future, "coverage");

  const points = future.map((d) => {
    const { date, value, low, high } = z
      .object({
        date: z.iso.date(),
        high: z.number(),
        low: z.number().nonnegative(),
        value: z.number(),
      })
      .parse(d);

    insist(
      low <= value && value <= high && low < high,
      "Each forecast must lie within its published interval."
    );

    return { date, high, low };
  });

  return {
    forecast: { from: rows[start - 1].date },
    intervals: [
      {
        coverage,
        label: `${Intl.NumberFormat("en", { maximumFractionDigits: 6, style: "percent" }).format(coverage)} band`,
        points,
      },
    ],
  };
};

const group = (rows: Row[], context: "grey" | "opacity") => {
  const hero = rows.flatMap((r) =>
    z
      .literal([0, 1], { error: "Give focus 1 or 0 for every row." })
      .parse(r.focus) === 1
      ? [z.string().parse(r.label)]
      : []
  );

  insist(
    hero.length >= 2 && hero.length <= 4 && hero.length < rows.length,
    "Flag 2–4 names and keep the surrounding points."
  );

  return { context, hero, labelled: hero };
};

export const referenceMarks = (
  id: string,
  rows: Row[],
  print: (value: number) => string
) => {
  if (id === "R5") {
    return forecast(rows);
  }

  if (id === "F20" || id === "F21") {
    return group(rows, id === "F20" ? "grey" : "opacity");
  }

  if (id === "R2") {
    const from = constant(rows, "low");
    const to = constant(rows, "high");
    insist(
      rows.some(
        (row) =>
          row.value !== null &&
          (Number(row.value) < from || Number(row.value) > to)
      ),
      "No reading leaves the band."
    );

    return { references: [{ from, label: `${print(from)}–${print(to)}`, to }] };
  }

  if (id !== "R1" && id !== "R3" && id !== "R4") {
    return {};
  }

  const value = constant(rows, "target");
  const references = [{ emphasis: "above", label: print(value), value }];

  if (id === "R3") {
    insist(
      rows.some(
        (row) => Number(row.before) < value !== Number(row.after) < value
      ),
      "No pair crossed the target."
    );

    return { references };
  }

  if (id === "R1") {
    const meets = rows.filter((r) => Number(r.value) >= value).length;
    insist(
      meets > 0 && meets < rows.length,
      "The target must separate the counts."
    );

    return { references };
  }

  const from = constant(rows, "xLow");
  const to = constant(rows, "xHigh");
  insist(
    rows.some(
      (row) =>
        Number(row.x) >= from && Number(row.x) <= to && Number(row.y) >= value
    ),
    "No point clears the target in the selected region."
  );

  return { references, xReferences: [{ from, label: `${from}–${to}`, to }] };
};
