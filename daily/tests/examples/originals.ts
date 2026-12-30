import { activeDaysDemo } from "../../../src/charts/forms/brushed-overview.data";
import { signupMonthsDemo } from "../../../src/charts/forms/radial-year.data";
import type { Ink, Row } from "../../../src/edition/recipe";

interface Example {
  options: Partial<
    Pick<Ink, "emphasis" | "labels" | "unit" | "unitNote" | "yLabel">
  > & { format: "exact"; unitNote: string };
  rows: Row[];
}

const note = (unitNote: string) => ({ format: "exact" as const, unitNote });

const iso = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

const span = (length: number) => Array.from({ length }, (_, i) => i);

const wave = (i: number, period: number, mid: number, swing: number) =>
  Math.round(mid + swing * Math.sin((i / period) * Math.PI * 2));

const cross = (rows: string[], columns: string[], values: number[][]) =>
  rows.flatMap((row, r) =>
    columns.map((column, c) => ({ column, row, value: values[r]?.[c] ?? 0 }))
  );

const items = (keys: string[], data: Row[string][][]): Row[] =>
  data.map((d) => Object.fromEntries(keys.map((k, i) => [k, d[i] ?? null])));

const states = "CA TX FL NY PA IL OH GA NC MI NJ VA".split(" ");

export const originalExamples = {
  M1: {
    options: { ...note("Libraries per state"), yLabel: "libraries" },
    rows: states.map((state, i) => ({ state, value: 940 - i * 61 })),
  },
  M2: {
    options: { ...note("Cups per person a day"), yLabel: "cups" },
    rows: items(
      ["country", "code", "value"],
      [
        ["Finland", "FI", 3.8],
        ["Norway", "NO", 3.2],
        ["Canada", "CA", 2.7],
        ["Sweden", "SE", 2.5],
        ["Brazil", "BR", 2.2],
        ["Germany", "DE", 2],
        ["United States of America", "US", 1.7],
        ["France", "FR", 1.5],
        ["Japan", "JP", 1.1],
        ["Australia", "AU", 0.9],
        ["India", "IN", 0.1],
      ]
    ),
  },
  O1: {
    options: note("Visitors a day"),
    rows: span(61).map((i) => ({
      date: iso(2026, 5, 1 + i),
      value: wave(i, 30, 420, 90) + ((i * 37) % 53) + (i === 40 ? 120 : 0),
    })),
  },
  O10: {
    options: note("Share of each nation's land, %"),
    rows: cross(
      ["England", "Wales", "Scotland"],
      ["Farm", "Wood", "Other"],
      [
        [69, 10, 21],
        [62, 16, 22],
        [56, 19, 25],
      ]
    ),
  },
  O11: {
    options: {
      ...note("Share of orders, %"),
      labels: ["2025", "2026"],
      yLabel: "pt",
    },
    rows: items(
      ["label", "before", "after"],
      [
        ["Paint", 63, 71],
        ["Tile", 47, 44],
        ["Flooring", 41, 52],
        ["Stone", 31, 38],
      ]
    ),
  },
  O12: {
    options: note("Year to date against target"),
    rows: items(
      ["label", "value", "target", "low", "middle", "high", "unit"],
      [
        ["Members", 3100, 3000, 2000, 2700, 3500, "people"],
        ["Loans", 820, 1000, 500, 800, 1200, "books"],
        ["Events", 44, 48, 24, 36, 60, null],
      ]
    ),
  },
  O13: {
    options: { ...note("Members by age"), labels: ["Men", "Women"] },
    rows: items(
      ["label", "left", "right"],
      [
        ["65+", 160, 240],
        ["45–64", 310, 390],
        ["25–44", 420, 460],
        ["Under 25", 190, 210],
      ]
    ),
  },
  O2: {
    options: { ...note("Price in pounds"), labels: ["2014", "2024"] },
    rows: items(
      ["label", "before", "after"],
      [
        ["Lager", 3.37, 4.77],
        ["Tea", 1.66, 2.6],
        ["Loaf", 1.16, 1.4],
      ]
    ),
  },
  O3: {
    options: note("Thousand hectares"),
    rows: cross(
      ["Wheat", "Barley", "Oats", "Maize"],
      ["1984", "2004", "2024"],
      [
        [1939, 1990, 1531],
        [1980, 1007, 1194],
        [105, 108, 182],
        [16, 118, 266],
      ]
    ),
  },
  O4: {
    options: { ...note("Vote share by seat, %"), yLabel: "Seats" },
    rows: (
      [
        ["Labour", [8, 13, 23, 30, 35, 39, 41, 44, 47, 51, 54]],
        ["Tory", [5, 8, 12, 16, 22, 26, 29, 31, 33, 36, 39]],
        ["Reform", [5, 6, 9, 12, 14, 16, 17, 19, 21, 24, 26]],
      ] as const
    ).flatMap(([label, q]) =>
      [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95].map((percentile, i) => ({
        label,
        percentile,
        value: q[i] ?? 0,
      }))
    ),
  },
  O5: {
    options: {
      ...note("Weekly mean temperature, °C"),
      labels: ["2022", "Normal"],
    },
    rows: span(52).map((i) => ({
      baseline: wave(i - 16, 52, 10, 6),
      date: iso(2022, 0, 1 + i * 7),
      value: wave(i - 16, 52, 11, 7) + ((i * 5) % 5) - 2,
    })),
  },
  O6: {
    options: note("Trade both ways, £bn"),
    rows: items(
      ["source", "target", "value"],
      [
        ["UK", "EU", 79],
        ["UK", "US", 61],
        ["UK", "China", 18],
        ["EU", "US", 92],
        ["EU", "China", 70],
        ["US", "China", 45],
      ]
    ),
  },
  O7: {
    options: note("Central England, 2022 · Mean daily high, °C"),
    rows: signupMonthsDemo.map(({ date, value }) => ({
      date: date.toISOString().slice(0, 10),
      value,
    })),
  },
  O8: {
    options: note("Central England, 2022 · Daily high, °C"),
    rows: activeDaysDemo.map(({ date, value }) => ({
      date: date.toISOString().slice(0, 10),
      value,
    })),
  },
  O9: {
    options: { ...note("Towers by county"), yLabel: "towers" },
    rows: items(
      ["group", "label", "value"],
      [
        ["England", "Devon", 98],
        ["England", "Somerset", 74],
        ["England", "Norfolk", 62],
        ["England", "Kent", 41],
        ["Wales", "Powys", 19],
        ["Wales", "Gwent", 14],
        ["Wales", "Dyfed", 11],
      ]
    ),
  },
} satisfies Record<string, Example>;
