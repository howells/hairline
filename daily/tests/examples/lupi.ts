import { calendarHeatDemo } from "../../../src/charts/lupi/calendar-heat.data";
import type { Ink, Row } from "../../../src/edition/recipe";

interface Example {
  options: Partial<
    Pick<Ink, "emphasis" | "labels" | "unit" | "unitNote" | "yLabel">
  > & { format: "exact" | "decimal"; unitNote: string };
  rows: Row[];
}

const cross = (
  rows: string[],
  columns: string[],
  value: (r: number, c: number) => number
) =>
  rows.flatMap((row, r) =>
    columns.map((column, c) => ({ column, row, value: value(r, c) }))
  );

const items = (names: string[], values: number[]) =>
  names.map((label, i) => ({ label, value: values[i] ?? 0 }));

const iso = (year: number, offset: number) =>
  new Date(Date.UTC(year, 0, 1 + offset)).toISOString().slice(0, 10);

const span = (length: number) => Array.from({ length }, (_, i) => i);

const note = (unitNote: string) => ({ format: "exact" as const, unitNote });

export const lupiExamples = {
  L1: {
    options: { ...note("Sightings per week"), yLabel: "week" },
    rows: ["Swift", "Cuckoo", "Martin"].flatMap((name, i) =>
      span(12 - i * 2).map((k) => ({
        name,
        period: i * 2 + k + 1,
        value: 3 + ((k * 3 + i) % 11),
      }))
    ),
  },
  L10: {
    options: {
      ...note("Reach is peak strength · Outline marks strong flares"),
      yLabel: "strong",
    },
    rows: span(14).map((i) => ({
      flag: i % 5 === 0 ? 1 : 0,
      hour: (i * 5) % 24,
      id: `${i}`,
      label: `Flare ${i + 1}`,
      minutes: 20 + i * 8,
      size: 1 + (i % 6),
    })),
  },
  L11: {
    options: note("Sea area histories"),
    rows: [
      { event: "added", name: "Viking", year: 1984 },
      { event: "changed", name: "Viking", year: 2002 },
      { event: "added", name: "Utsire", year: 1990 },
      { event: "paused", name: "Utsire", year: 2000 },
      { event: "resumed", name: "Utsire", year: 2008 },
      { event: "added", name: "Heligoland", year: 1986 },
      { event: "dropped", name: "Heligoland", year: 2015 },
    ],
  },
  L12: {
    options: note("One dot per light"),
    rows: span(30).map((i) => ({
      name: `Light ${i + 1}`,
      owner: ["North", "Irish", "Trinity"][i % 5 === 0 ? 2 : i % 2] ?? "",
    })),
  },
  L13: {
    options: note("One cohort of members"),
    rows: items(["Joined", "Borrowed", "Renewed", "Gave"], [900, 610, 340, 90]),
  },
  L14: {
    options: note("One seed is one donor"),
    rows: items(["Local", "Alumni", "Trusts", "Others"], [48, 30, 14, 8]),
  },
  L15: {
    options: note("Of 40 people asked"),
    rows: items(["Park", "Museum", "Coast"], [31, 18, 24]).map((d) => ({
      ...d,
      total: 40,
    })),
  },
  L16: {
    options: { ...note("Times each pair appears"), labels: ["First", "Next"] },
    rows: cross(
      ["A", "E", "T", "N"],
      ["H", "R", "S", "D"],
      (r, c) => 3 + ((r * 5 + c * 7) % 23)
    ),
  },
  L17: {
    options: {
      ...note("Births a day in England and Wales, 2016"),
      yLabel: "births",
    },
    rows: calendarHeatDemo.map(({ date, value }) => ({ date, value })),
  },
  L19: {
    options: {
      ...note("Mean January temperature, degrees C"),
      format: "decimal",
    },
    rows: ["1990s", "2000s", "2010s"].flatMap((label, g) =>
      span(31).map((i) => ({ label, value: g + ((i * 7) % 13) / 2 }))
    ),
  },
  L2: {
    options: note("One tick is one puzzle"),
    rows: items(["Ann", "Bo", "Cy", "Di"], [4, 9, 15, 22]),
  },
  L20: {
    options: { ...note("Each rule has its own range"), emphasis: "Brie" },
    rows: cross(
      ["Brie", "Cheddar", "Feta", "Gouda"],
      ["Fat", "Salt", "Age", "Price"],
      (r, c) => 1 + ((r * 3 + c * 5) % 7) + r * 0.1
    ),
  },
  L3: {
    options: {
      ...note("Dot is high, stem foot is low, in metres"),
      labels: ["High", "Low"],
    },
    rows: span(30).map((i) => ({
      date: iso(2026, i),
      low: -1 + (i % 4) * 0.2,
      value: 2 + (i % 7) * 0.3,
    })),
  },
  L4: {
    options: note("Hectares planted"),
    rows: cross(
      ["Oak", "Pine", "Birch"],
      ["2022", "2023", "2024", "2025"],
      (r, c) => 2 + r * 3 + c * 4
    ),
  },
  L5: {
    options: { ...note("One thread per storm"), yLabel: "storm" },
    rows: span(18).map((i) => ({
      id: `Storm ${i + 1}`,
      theme: ["Birds", "Trees", "People"][i % 3] ?? "",
    })),
  },
  L6: {
    options: note("Dot area is hectares; lines join shared parentage"),
    rows: ["Pinot", "Muscat", "Gouais"].flatMap((cluster, c) =>
      span(8 - c * 2).map((i) => ({
        cluster,
        link: c > 0 && i === 0 ? "Pinot" : null,
        member: `${cluster} ${i + 1}`,
        value: 10 + i * 5,
      }))
    ),
  },
  L7: {
    options: { ...note("Position between poles"), emphasis: "Ben" },
    rows: [
      ["Height", "Low", "High"],
      ["Crowds", "Quiet", "Busy"],
      ["Rock", "Soft", "Hard"],
    ].flatMap(([row = "", left = "", right = ""], r) =>
      ["Ben", "Snow", "Sca"].map((column, c) => ({
        column,
        left,
        right,
        row,
        value: ((r + 1) * (c + 2)) / 14,
      }))
    ),
  },
  L8: {
    options: { ...note("Years of life gained"), yLabel: "years" },
    rows: cross(
      ["Women", "Men"],
      span(9).map((i) => `${1940 + i * 10}`),
      (r, c) => 1 + r + c
    ),
  },
  L9: {
    options: {
      ...note("Area: tonnes. Core: tonnes a hectare. Ring: a fall"),
      labels: ["tonnes", "Yield"],
      yLabel: "Fell on the year before",
    },
    rows: ["Brazil", "Vietnam", "Peru"].flatMap((category, c) =>
      span(4).map((i) => ({
        category,
        core: 1 + c * 0.5 + i * 0.1,
        flag: i === 2 ? 1 : 0,
        value: 10 + c * 5 + (i % 3) * 4,
        year: 2022 + i,
      }))
    ),
  },
} satisfies Record<string, Example>;
