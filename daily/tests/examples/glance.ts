// Invented smoke-test rows for G3-G23 and B1-B5, compact enough for a phone.

const date = (i: number) =>
  new Date(Date.UTC(2025, 11, 1 + i)).toISOString().slice(0, 10);

const days = (n: number) => Array.from({ length: n }, (_, i) => date(i));

const table = (rows: string[], columns: string[], values: number[][]) =>
  rows.flatMap((row, i) =>
    columns.map((column, j) => ({ column, row, value: values[i][j] }))
  );

const options = (unitNote: string) => ({
  format: "exact",
  unitNote,
});

const sizes = {
  Ash: 12,
  Beck: 5,
  Cole: 4,
  Dene: 3,
  Ember: 2,
};

type Name = keyof typeof sizes;

const link = (source: Name, target: Name, value: number) => ({
  source,
  sourceValue: sizes[source],
  target,
  targetValue: sizes[target],
  value,
});

const streams = [
  link("Beck", "Ash", 5),
  link("Cole", "Ash", 4),
  link("Dene", "Ash", 3),
  link("Ember", "Beck", 2),
];

const grouped = streams.map((l) => ({
  ...l,
  sourceGroup: l.source === "Cole" || l.source === "Dene" ? "South" : "North",
  targetGroup: "North",
}));

const hubbed = grouped.map((l) => ({
  ...l,
  sourceHub: l.source === "Cole" ? 1 : 0,
  targetHub: l.target === "Ash" ? 1 : 0,
}));

const paths = [
  ["Lion", "Cats", "Carnivores"],
  ["Tiger", "Cats", "Carnivores"],
  ["Wolf", "Dogs", "Carnivores"],
  ["Horse", "Horses", "Hoofed"],
  ["Zebra", "Horses", "Hoofed"],
];

const teams = ["Leeds", "York", "Hull"];

export const glanceExamples = {
  B1: { options: options("Dot: length · line: shared km"), rows: grouped },
  B2: { options: options("Dot: visits · line: services"), rows: hubbed },
  B3: {
    options: options("One thread per species"),
    rows: paths.flatMap(([species, family, order]) =>
      [
        ["Species", species],
        ["Family", family],
        ["Order", order],
      ].map(([column, label]) => ({ column, label, row: species }))
    ),
  },
  B4: {
    options: { ...options("Dot: length · line: shared km"), emphasis: "Ash" },
    rows: grouped,
  },
  B5: {
    options: { ...options("Dot: visits · line: services"), emphasis: "Ash" },
    rows: hubbed,
  },
  G10: {
    options: options("Change in births"),
    rows: [
      { label: "Ada", value: 42 },
      { label: "Ivy", value: 18 },
      { label: "Max", value: -12 },
      { label: "Leo", value: -31 },
    ],
  },
  G11: { options: options("Mean flow, m³/s"), rows: streams },
  G12: {
    options: options("Daily mean, °C"),
    rows: days(14).map((d, i) => ({ date: d, value: 6 - i })),
  },
  G13: {
    options: { ...options("Share of adults · minutes a day"), unit: 100 },
    rows: [
      { label: "Television", share: 55, value: 180 },
      { label: "Reading", share: 25, value: 40 },
      { label: "Sport", share: 20, value: 55 },
    ],
  },
  G14: {
    options: options("Tide height, m"),
    rows: table(
      ["Dock", "Bridge", "Weir"],
      ["00", "03", "06", "09", "12", "15"],
      [
        [1, 3, 5, 3, 1, 2],
        [2, 1, 3, 5, 3, 1],
        [3, 2, 1, 3, 5, 3],
      ]
    ),
  },
  G15: {
    options: { ...options("One ring per year"), yLabel: "days after 21 March" },
    rows: ["1800s", "1900s"].flatMap((label, g) =>
      Array.from({ length: 12 }, (_, i) => ({
        label,
        name: `${1800 + g * 100 + i}`,
        value: (i * 7 + g * 3) % 34,
      }))
    ),
  },
  G16: {
    options: options("Passengers, millions"),
    rows: table(
      teams,
      ["2023", "2024", "2025"],
      [
        [30, 34, 36],
        [24, 35, 41],
        [20, 22, 27],
      ]
    ),
  },
  G17: {
    options: options("Swell height, cm"),
    rows: days(20).map((d, i) => ({ date: d, value: 80 + ((i * 17) % 40) })),
  },
  G18: {
    options: { ...options("Goals"), yLabel: "2025 season" },
    rows: days(12).map((d, i) => ({ date: d, value: i * 3 })),
  },
  G19: {
    options: options("Bell weight, cwt"),
    rows: ["Six", "Eight"].flatMap((label, g) =>
      Array.from({ length: 16 }, (_, i) => ({
        label,
        value: 6 + g * 4 + ((i * 5) % 9),
      }))
    ),
  },
  G20: {
    options: options("% of households"),
    rows: table(
      ["Low", "Middle", "High"],
      ["Car", "Dryer", "Console"],
      [
        [45, 40, 20],
        [78, 58, 38],
        [93, 70, 52],
      ]
    ),
  },
  G21: {
    options: options("League position"),
    rows: table(
      teams,
      ["2023", "2024", "2025"],
      [
        [1, 2, 3],
        [3, 1, 1],
        [2, 3, 2],
      ]
    ),
  },
  G22: {
    options: { ...options("Votes"), unit: 100 },
    rows: [
      { source: "Blue", target: "Aye", value: 35 },
      { source: "Blue", target: "No", value: 20 },
      { source: "Red", target: "Aye", value: 30 },
      { source: "Red", target: "No", value: 15 },
    ],
  },
  G23: {
    options: { ...options("Mean flow, m³/s"), emphasis: "Beck" },
    rows: streams,
  },
  G3: {
    options: options("Pence a pint"),
    rows: [
      { label: "1990", value: 118 },
      { label: "2008", value: 265 },
      { label: "2025", value: 483 },
    ],
  },
  G4: {
    options: { ...options("% of pollen reads"), unit: 100 },
    rows: [
      { label: "Bramble", value: 52 },
      { label: "Clover", value: 31 },
      { label: "Other", value: 17 },
    ],
  },
  G5: {
    options: { ...options("Words, thousands · page: 50"), unit: 50 },
    rows: [
      { label: "Emma", value: 160 },
      { label: "Ulysses", value: 265 },
      { label: "Clarissa", value: 950 },
    ],
  },
  G6: { options: options("Moves both ways, thousands"), rows: streams },
  G7: {
    options: options("Language branches"),
    rows: [
      ["Indo-European", "Germanic"],
      ["Indo-European", "Romance"],
      ["Germanic", "English"],
      ["Germanic", "German"],
      ["Romance", "French"],
      ["Romance", "Spanish"],
    ].map(([source, target]) => ({ source, target })),
  },
  G8: {
    options: {
      ...options("Rain, mm · river, m³/s"),
      labels: ["rain", "river"],
    },
    rows: days(21).map((d, i) => ({
      date: d,
      input: (i * 7) % 13,
      output: 20 + (((i + 19) * 7) % 13) * 3,
    })),
  },
  G9: {
    options: {
      ...options("Diameter, km"),
      labels: ["inclination", "eccentricity"],
    },
    rows: [
      { label: "Ceres", value: 939, x: 10.6, y: 0.08 },
      { label: "Vesta", value: 525, x: 7.1, y: 0.09 },
      { label: "Pallas", value: 512, x: 34.8, y: 0.23 },
      { label: "Hygiea", value: 434, x: 3.8, y: 0.11 },
    ],
  },
};
