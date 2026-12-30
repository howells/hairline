import { z } from "zod";

import { AreaDifference } from "../charts/forms/area-difference";
import { BrushedOverview } from "../charts/forms/brushed-overview";
import { RadialYear } from "../charts/forms/radial-year";
import { DailyUsers } from "../charts/originals/daily-users";
import { oneLargest, sideNames } from "./original-shared";
import { day, insist, quantity, recipe } from "./recipe";
import { consecutiveDays, dated, evenlySpaced, table } from "./shape";

const points = (rows: { date: string; value: number }[]) =>
  rows.map((d) => ({ date: new Date(d.date), value: d.value }));

export const O1 = recipe(
  "Rows `date`, `value`: 35–100 consecutive days in date order with no gaps, one unit, one untied positive maximum; stems measure each day from its weekly mean; scale large numbers in SQL.",
  dated(35, 100),
  [],
  (rows, ink) => {
    consecutiveDays(rows.map((d) => d.date));
    oneLargest(
      rows.map((d) => d.value),
      "value"
    );

    return (
      <DailyUsers data={points(rows)} format={ink.format} height={ink.height} />
    );
  }
);

export const O5 = recipe(
  "Rows `date` (week start), `value` (measured), `baseline` (what it is set against): 13–106 consecutive weeks in order, both in one unit on one basis; options.labels names value then baseline, 12 characters each.",
  table({ baseline: z.number(), date: day, value: z.number() }, 13, 106),
  ["labels"],
  (rows, ink) => {
    const dates = rows.map((d) => d.date);
    evenlySpaced(dates);
    insist(
      Date.parse(dates[1]) - Date.parse(dates[0]) === 7 * 86_400_000,
      "Give one row per consecutive week."
    );

    return (
      <AreaDifference
        data={rows.map((d) => ({
          actual: d.value,
          plan: d.baseline,
          week: new Date(d.date),
        }))}
        format={ink.format}
        series={sideNames(ink)}
      />
    );
  }
);

export const O7 = recipe(
  "Rows `date` (first of the month), `value` (nonnegative, one unit): exactly 12 consecutive months in order, with one untied positive peak.",
  table({ date: day, value: quantity }, 12, 12),
  [],
  (rows, ink) => {
    const months = rows.map((d) => {
      const date = new Date(d.date);
      insist(date.getUTCDate() === 1, "Date each month on its first day.");

      return date.getUTCFullYear() * 12 + date.getUTCMonth();
    });

    insist(
      months.every((m, i) => i === 0 || m === months[i - 1] + 1),
      "Give 12 consecutive months in order."
    );
    oneLargest(
      rows.map((d) => d.value),
      "month"
    );

    return (
      <RadialYear data={points(rows)} format={ink.format} glyphKey={false} />
    );
  }
);

export const O8 = recipe(
  "Rows `date`, `value`: 90–731 consecutive days in order with no gaps, one unit; the drawing opens on the 63 days or fewer around the highest day, over a strip of the whole run.",
  dated(90, 731),
  [],
  (rows, ink) => {
    consecutiveDays(rows.map((d) => d.date));

    return <BrushedOverview data={points(rows)} format={ink.format} />;
  }
);
