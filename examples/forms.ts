const day = (i: number) =>
  new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10);

const daily = [
  28, 34, 42, 52, 47, 21, 14, 34, 42, 47, 63, 56, 26, 18, 44, 52, 57, 82, 66,
  40, 25,
];

export const formsExamples = {
  "daily-users": {
    data: daily.map((value, i) => ({ date: day(i), value })),
    unitNote: "Daily arrivals and their weekly mean",
  },
  "revenue-by-plan": {
    data: [
      { plan: "Team", prior: 180, revenue: 275 },
      { plan: "Studio", prior: 120, revenue: 150 },
      { plan: "Solo", prior: 85, revenue: 105 },
    ],
    periods: ["2024", "2025"],
    unitNote: "Revenue · £ thousands",
  },
  "feature-rank": {
    periods: ["Q1", "Q2", "Q3", "Q4"],
    data: [
      { feature: "Print", weekly: [20, 30, 26, 22] },
      { feature: "Audio", weekly: [12, 25, 29, 34] },
      { feature: "Web", weekly: [32, 28, 21, 17] },
    ],
    unit: "Stories",
  },
  "response-time": {
    noun: "Minutes",
    data: [
      { channel: "Mail", q: [4, 6, 11, 14, 16, 18, 21, 25, 29, 35, 48] },
      { channel: "Chat", q: [1, 2, 4, 5, 6, 7, 9, 11, 13, 17, 26] },
    ],
  },
  "area-difference": {
    series: ["Actual", "Plan"],
    data: [23, 24, 22, 21, 29, 35, 30, 28, 34, 40].map((actual, i) => ({
      actual,
      plan: 22 + i * 1.5,
      week: day(i * 7),
    })),
    unitNote: "Weekly orders · Thousands",
  },
  "chord-ring": {
    data: {
      teams: ["Design", "Type", "Film", "Print"],
      matrix: [
        [0, 14, 9, 10],
        [14, 0, 6, 15],
        [9, 6, 0, 2],
        [10, 15, 2, 0],
      ],
    },
    unitNote: "Joint projects",
  },
  "radial-year": {
    measure: "Rainfall",
    data: [57, 41, 49, 46, 43, 48, 53, 58, 62, 85, 78, 66].map((value, i) => ({
      value,
      date: new Date(Date.UTC(2025, i, 1)).toISOString().slice(0, 10),
    })),
    unitNote: "Monthly rainfall in mm",
  },
  "brushed-overview": {
    data: [...daily, ...daily, ...daily, 46, 47, 56, 89, 65, 33, 19].map(
      (value, i) => ({ value, date: day(i) })
    ),
    unitNote: "Daily arrivals",
  },
  "circle-pack": {
    data: {
      name: "Collection",
      children: [
        {
          name: "Textiles",
          children: [
            { name: "Wool", value: 9 },
            { name: "Linen", value: 13 },
          ],
        },
        {
          name: "Furniture",
          children: [
            { name: "Chairs", value: 26 },
            { name: "Tables", value: 7 },
            { name: "Benches", value: 12 },
          ],
        },
      ],
    },
    noun: "Pieces",
  },
  "hatched-stack": {
    data: {
      kinds: [
        { name: "Foot", texture: "level" },
        { name: "Bus", texture: "dots" },
        { name: "Rail", texture: "upright" },
      ],
      rows: [
        { team: "Centre", shares: [52, 28, 20] },
        { team: "Outer", shares: [12, 30, 58] },
        { team: "North", shares: [27, 38, 35] },
      ],
    },
    unitNote: "Share of journeys · %",
  },
  "arrow-plot": {
    periods: ["2019", "2025"],
    data: [
      { label: "Rail", before: 24, after: 42 },
      { label: "Car", before: 51, after: 34 },
      { label: "Bus", before: 17, after: 16 },
    ],
    unit: "%",
  },
  bullet: {
    data: [
      {
        label: "Solar",
        ranges: [10, 20, 30],
        target: 25,
        value: 22,
        unit: "MW",
      },
      {
        label: "Wind",
        ranges: [20, 40, 60],
        target: 45,
        value: 49,
        unit: "MW",
      },
    ],
  },
  pyramid: {
    sides: ["City", "Rural"],
    data: [
      { label: "65+", left: 26, right: 41 },
      { label: "45–64", left: 36, right: 45 },
      { label: "25–44", left: 52, right: 29 },
      { label: "0–24", left: 42, right: 23 },
    ],
    unitNote: "Residents by age · Thousands",
  },
};
