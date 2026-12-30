import type { ChartBrief } from "@howells/hairline/schema";
import { median } from "d3-array";

import { dumbbellQueueDemo } from "../../src/charts/basics/dumbbell-queue.data";
import { hairlineAreaDemo } from "../../src/charts/basics/hairline-area.data";
import { plumbScatterDemo } from "../../src/charts/basics/plumb-scatter.data";
import { rangeDemo } from "../../src/charts/basics/references.data";
import { rungBarsDemo } from "../../src/charts/basics/rung-bars.data";
import { activeDaysDemo } from "../../src/charts/forms/brushed-overview.data";
import { calendarHeatDemo } from "../../src/charts/lupi/calendar-heat.data";
import { dailyUsers } from "../../src/charts/originals/daily-users.data";
import { byWeekday } from "../../src/schema/selection/calendar";

// GOV.UK calendars, divisions.england-and-wales.2016. Includes the substitute Christmas day.
// https://raw.githubusercontent.com/alphagov/calendars/master/lib/data/bank-holidays.json
const holidays = new Set([
  "2016-01-01",
  "2016-03-25",
  "2016-03-28",
  "2016-05-02",
  "2016-05-30",
  "2016-08-29",
  "2016-12-26",
  "2016-12-27",
]);

const iso = ({ date, value }: { date: Date; value: number }) => ({
  date: date.toISOString().slice(0, 10),
  value,
});

export const summers = {
  question: "peak-and-run",
  series: [
    dailyUsers.map(iso),
    activeDaysDemo.flatMap((d) =>
      d.date.getUTCMonth() >= 5 && d.date.getUTCMonth() <= 7 ? [iso(d)] : []
    ),
  ],
  threshold: 25,
  unit: "°C",
} satisfies ChartBrief;

export const births = {
  question: "weekday-exceptions",
  rows: calendarHeatDemo.map((d) => ({ ...d, event: holidays.has(d.date) })),
  unit: "Births per day",
} satisfies ChartBrief;

export const birthGroups = byWeekday(births.rows);

export const medians = birthGroups.groups.map((group) =>
  median(group, (d) => d.value)
);

const museums = {
  periods: ["2019", "2025"] satisfies [string, string],
  rows: dumbbellQueueDemo.map(({ label, before, after }) => ({
    after,
    before,
    label,
  })),
  unit: "Visits in millions",
};

const daylight = {
  rows: hairlineAreaDemo.map(({ date, value }) => ({ date, value })),
  unit: "Hours of daylight",
};

export const stories = {
  "Do countries with more orchard land get higher apple yields?": {
    question: "relationship",
    rows: plumbScatterDemo,
    xUnit: "Harvested area, thousand ha",
    yUnit: "Yield, t/ha",
  },
  "How did Central England warm up in July 2022?": {
    question: "trajectory",
    rows: summers.series[1].filter((d) => d.date.startsWith("2022-07")),
    unit: "Daily maximum, °C",
  },
  "How far did visits move for each group?": { ...museums, question: "change" },
  "How much daylight did Tromsø get each day?": {
    ...daylight,
    question: "volume",
  },
  "How precise are these 2023 adult vaping estimates?": {
    coverage: 0.95,
    question: "uncertainty",
    rows: rangeDemo,
    unit: "Adults, %",
  },
  "Which museum groups overtook Tate?": {
    ...museums,
    question: "overtake",
    subject: "Tate",
  },
  "Which years had the most magnitude 7+ earthquakes?": {
    perMark: 1,
    question: "compare",
    rows: rungBarsDemo,
    unit: "Earthquakes",
  },
} satisfies Record<string, ChartBrief>;
