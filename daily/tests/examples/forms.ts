// Compact made-up rows that exercise each F recipe.
const month = (i: number) => `2026-${String(i + 1).padStart(2, "0")}-01`;

interface Extra {
  labels?: [string, string];
  unit?: number;
  yLabel?: string;
}

const note = (unitNote: string, more: Extra = {}) => ({
  format: "exact",
  unitNote,
  ...more,
});

const byMonth = (names: string[]) =>
  names.flatMap((series, k) =>
    Array.from({ length: 12 }, (_, i) => ({
      date: month(i),
      series,
      value: 20 + k * 6 + ((i * (k + 2)) % 9),
    }))
  );

const table = <T>(
  rows: string[],
  columns: string[],
  cell: (row: string, column: string, i: number) => T
) => rows.flatMap((r, i) => columns.map((c) => cell(r, c, i)));

export const formExamples = {
  F10: {
    options: note("Calls; dot size runs from smallest to largest count"),
    rows: table(
      ["Mon", "Tue", "Wed"],
      ["09:00", "12:00", "15:00", "18:00"],
      (row, column, i) => ({ column, row, value: 4 + i * 3 + column.length })
    ),
  },
  F11: {
    options: note("Rainfall, mm; one tick is 1% of target", {
      labels: ["So far", "To go"],
    }),
    rows: [{ target: 800, value: 512 }],
  },
  F13: {
    options: note("Million litres"),
    rows: [
      { label: "Bottled", parent: "Liquid", value: 48 },
      { label: "Cream", parent: "Liquid", value: 12 },
      { label: "Cheese", parent: "Made", value: 30 },
      { label: "Butter", parent: "Made", value: 10 },
    ],
  },
  F14: {
    options: note("Runners by finish time, minutes; one rung is 2 runners", {
      unit: 2,
    }),
    rows: [8, 24, 52, 40, 20, 10].map((count, i) => ({
      count,
      x0: 180 + i * 20,
      x1: 200 + i * 20,
    })),
  },
  F15: {
    options: note("Daily sunshine, hours; whiskers are minimum and maximum"),
    rows: [
      { label: "Winter", max: 8, median: 2, min: 0, q1: 1, q3: 4 },
      { label: "Spring", max: 13, median: 6, min: 0, q1: 3, q3: 9 },
      { label: "Summer", max: 15, median: 7, min: 1, q1: 4, q3: 10 },
    ],
  },
  F16: {
    options: note("Runs a month"),
    rows: byMonth(["Web", "API", "Cron"]),
  },
  F17: {
    options: note("Pence; hollow closed up, closed days take no space", {
      yLabel: "p",
    }),
    rows: [5, 6, 7, 8, 9, 12, 13, 14].map((d, i) => ({
      close: 102 + i,
      date: `2026-01-${String(d).padStart(2, "0")}`,
      high: 105 + i,
      low: 98 + i,
      open: 100 + i + (i % 3),
    })),
  },
  F18: {
    options: note("GWh a month"),
    rows: byMonth(["Supply", "Demand"]),
  },
  F19: {
    options: note("TWh; one rung is 1 TWh", { unit: 1 }),
    rows: table(
      ["Gas", "Wind"],
      ["Q1", "Q2", "Q3", "Q4"],
      (series, label, i) => ({
        label,
        series,
        value: 18 - i * 4 + Number(label[1]),
      })
    ),
  },
  F4: {
    options: note("Pounds a year; one tick is 1%"),
    rows: [
      { label: "Wholesale", value: 720 },
      { label: "Networks", value: 396 },
      { label: "Operating", value: 270 },
      { label: "Policy", value: 215 },
      { label: "Other", value: 154 },
    ],
  },
  F6: {
    options: note("Share of workers, %; one rung is 1 point", {
      labels: ["2011", "2021"],
      unit: 1,
    }),
    rows: [
      { after: 45, before: 55, label: "Driving" },
      { after: 31, before: 10, label: "At home" },
      { after: 8, before: 10, label: "On foot" },
      { after: 5, before: 7, label: "Bus" },
    ],
  },
  F7: {
    options: note("Medals; one rung is 1 medal", { unit: 1 }),
    rows: [
      { label: "Rio 2016", series: "Gold", value: 27 },
      { label: "Rio 2016", series: "Silver", value: 23 },
      { label: "Rio 2016", series: "Bronze", value: 17 },
      { label: "Tokyo", series: "Gold", value: 22 },
      { label: "Tokyo", series: "Silver", value: 20 },
      { label: "Tokyo", series: "Bronze", value: 22 },
    ],
  },
  F9: {
    options: note("Billion tonnes; one rung is 1 billion", { unit: 1 }),
    rows: [
      { label: "Fossil", total: 0, value: 36 },
      { label: "Land", total: 0, value: 5 },
      { label: "Emitted", total: 1, value: null },
      { label: "Ocean", total: 0, value: -12 },
      { label: "Plants", total: 0, value: -9 },
      { label: "Air", total: 1, value: null },
    ],
  },
};
