import { z } from "zod";

import { BarcodeLollipop } from "../charts/lupi/barcode-lollipop";
import { CalendarHeat } from "../charts/lupi/calendar-heat";
import { LaunchFan } from "../charts/lupi/launch-fan";
import { RadialPatchwork } from "../charts/lupi/radial-patchwork";
import { TrendLineage } from "../charts/lupi/trend-lineage";
import {
  day,
  insist,
  label,
  periods,
  quantity,
  recipe,
  unique,
} from "./recipe";
import { distinct, named, required, short, table, within } from "./shape";

const DAY = 86_400_000;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

const consecutive = (dates: string[]) => {
  insist(
    dates.every((d, i) => i === 0 || time(d) - time(dates[i - 1]) === DAY),
    "Give one row per consecutive day, oldest first."
  );
};

export const L1 = recipe(
  "Rows `name`, `period` (whole, from 1), `value` (nonnegative): 3–12 names with a reading for every period from each one's arrival to the shared last period (at most 120); options.yLabel is `week` or `month`.",
  table(
    {
      name: short,
      period: z.number().int().min(1).max(120),
      value: quantity,
    },
    3,
    1440
  ),
  ["emphasis", "yLabel"],
  (rows, ink) => {
    const names = distinct(rows.map((d) => d.name));
    within(names.length, 3, 12, "names");
    unique(rows.map((d) => JSON.stringify([d.name, d.period])));
    const last = Math.max(...rows.map((d) => d.period));

    const data = names.map((name) => {
      const own = rows
        .filter((d) => d.name === name)
        .toSorted((a, b) => a.period - b.period);

      const launch = own[0]?.period ?? 1;
      insist(
        own.length === last - launch + 1,
        `${name} is missing a period between its arrival and ${last}.`
      );
      const weekly = own.map((d) => d.value);

      return { launch, name, size: Math.max(...weekly), weekly };
    });

    return (
      <LaunchFan
        data={data}
        format={ink.format}
        height={ink.height - 30}
        highlight={named(ink.emphasis, names)}
        periods={last}
        unit={z.enum(["week", "month"]).parse(ink.yLabel)}
      />
    );
  }
);

export const L3 = recipe(
  "Rows `date` (ISO), `low`, `value` (the high, at least low; one unit): 7–120 consecutive days, oldest first; options.labels names the high then the low, and unitNote says which is the dot, which the stem foot, and the unit.",
  table({ date: day, low: z.number(), value: z.number() }, 7, 120),
  ["labels"],
  (rows, ink) => {
    consecutive(rows.map((d) => d.date));
    insist(
      rows.every((d) => d.low <= d.value),
      "Each low must not exceed its high."
    );

    return (
      <BarcodeLollipop
        data={rows.map((d) => ({ ...d, date: new Date(time(d.date)) }))}
        ends={periods(ink)}
        format={ink.format}
        glyphKey={false}
        height={ink.height}
      />
    );
  }
);

export const L10 = recipe(
  "Rows `id`, `label`, `hour` (0 to under 24), `minutes` (1–1440; under 16 draws as 16), `size` (positive reach, already transformed if logarithmic), `flag` (0 or 1): 2–80 events on one 24-hour clock; options.yLabel says what flag 1 means, and unitNote explains size and any transform.",
  table(
    {
      flag: z.literal([0, 1]),
      hour: quantity.lt(24),
      id: label,
      label: short,
      minutes: z.number().min(1).max(1440),
      size: z.number().positive(),
    },
    2,
    80
  ),
  ["yLabel"],
  (rows, ink) => {
    unique(rows.map((d) => d.id));

    const outlined = rows.some((d) => d.flag === 1)
      ? required(ink.yLabel, "the flag's meaning in options.yLabel")
      : undefined;

    return (
      <RadialPatchwork
        data={rows.map((d) => ({
          ...d,
          flag: undefined,
          flagged: d.flag === 1,
        }))}
        glyphKey={false}
        height={ink.height}
        outlined={outlined}
      />
    );
  }
);

type Event = "added" | "changed" | "dropped" | "paused" | "resumed";

const history = (name: string, events: { event: Event; year: number }[]) => {
  const [first, ...rest] = events;
  insist(first?.event === "added", `${name} must start with added.`);
  const reworked: number[] = [];
  const dormant: [number, number][] = [];
  let retired: number | undefined;
  let paused: number | undefined;
  let previous = first?.year ?? 0;

  for (const { event, year } of rest) {
    insist(
      year > previous && retired === undefined && event !== "added",
      `${name} needs one added, then later events in order, ending at dropped.`
    );
    previous = year;

    if (event === "paused") {
      insist(paused === undefined, `${name} is already paused.`);
      paused = year;
    } else if (event === "changed") {
      insist(paused === undefined, `${name} cannot change while paused.`);
      reworked.push(year);
    } else {
      insist(
        event === "dropped" || paused !== undefined,
        `${name} resumed without a pause.`
      );

      if (paused !== undefined) {
        dormant.push([paused, year]);
        paused = undefined;
      }

      if (event === "dropped") {
        retired = year;
      }
    }
  }

  insist(
    paused === undefined,
    `${name} must be resumed or dropped after pausing.`
  );

  return { dormant, name, retired, reworked, shipped: first?.year ?? 0 };
};

export const L11 = recipe(
  "Rows `name`, `year` (fractions allowed), `event` (`added`, `changed`, `paused`, `resumed` or `dropped`): 2–8 names, each starting with added and in year order, across 1–60 years; a pause ends in resumed or dropped.",
  table(
    {
      event: z.enum(["added", "changed", "paused", "resumed", "dropped"]),
      name: short,
      year: z.number().min(1000).max(3000),
    },
    2,
    80
  ),
  ["emphasis"],
  (rows, ink) => {
    const names = distinct(rows.map((d) => d.name));
    within(names.length, 2, 8, "names");
    const years = rows.map((d) => Math.floor(d.year));
    within(Math.max(...years) - Math.min(...years), 1, 60, "years of span");

    return (
      <TrendLineage
        data={names.map((name) =>
          history(
            name,
            rows.filter((d) => d.name === name)
          )
        )}
        height={ink.height}
        years={[Math.min(...years), Math.max(...years) + 1]}
        highlight={named(ink.emphasis, names)}
      />
    );
  }
);

export const L17 = recipe(
  "Rows `date` (ISO), `value` (whole, nonnegative count): every day of one calendar year from 1 January, in order; options.yLabel is the plural noun counted.",
  table({ date: day, value: quantity.int() }, 365, 366),
  ["yLabel"],
  (rows, ink) => {
    const dates = rows.map((d) => d.date);
    const year = dates[0]?.slice(0, 4);
    insist(
      dates[0] === `${year}-01-01` && dates.at(-1) === `${year}-12-31`,
      "Give one whole calendar year."
    );
    consecutive(dates);
    insist(
      new Set(rows.map((d) => d.value)).size > 1,
      "The counts never vary."
    );

    return (
      <CalendarHeat
        data={rows}
        unit={required(ink.yLabel, "the counted noun in options.yLabel")}
      />
    );
  }
);
