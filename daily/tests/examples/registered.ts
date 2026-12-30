// One tiny proof per distinct use of the registry, including the marks
// that the galleries add to an otherwise identical dataset.
const counts = [
  { label: "Sea", value: 18 },
  { label: "Road", value: 8 },
  { label: "Rail", value: 4 },
];

const countOptions = {
  emphasis: "Sea",
  format: "integer",
  unit: 1,
  unitNote: "Shipments",
};

const readings = [18, 21, 23, 30, 27, 22, 18, 23, 21, 27, 26, 19, 24, 22].map(
  (value, index) => ({
    date: new Date(Date.UTC(2025, 4, index + 1)).toISOString().slice(0, 10),
    value,
  })
);

const days = {
  options: {
    emphasis: readings[3].date,
    format: "integer",
    unitNote: "Orders per day",
  },
  rows: readings,
};

const pairs = [
  { after: 40, before: 80, label: "Rail" },
  { after: 66, before: 56, label: "Road" },
  { after: 20, before: 30, label: "Sea" },
];

const pair = {
  emphasis: "Rail",
  format: "integer",
  labels: ["2010", "2020"],
  unitNote: "Shipments",
};

const points = [
  { label: "Hill", x: 3, y: 40 },
  { label: "Dale", x: 2, y: 28 },
  { label: "Vale", x: 6, y: 14 },
  { label: "Park", x: 9, y: 35 },
  { label: "Moor", x: 5, y: 24 },
];

const axes = {
  emphasis: "Hill",
  format: "integer",
  unitNote: "Area, ha",
  yLabel: "Yield, t/ha",
};

const group = {
  options: axes,
  rows: points.map((p, i) => ({ ...p, focus: i === 0 || i === 3 ? 1 : 0 })),
};

export const registeredExamples = {
  D7: { options: pair, rows: pairs },
  F1: { options: countOptions, rows: counts },
  F12: { options: { ...pair, unit: 4 }, rows: pairs },
  F2: days,
  F20: group,
  F21: group,
  F3: days,
  F5: { options: countOptions, rows: counts },
  F8: { options: axes, rows: points },
  R1: {
    options: countOptions,
    rows: counts.map((r) => ({ ...r, target: 11 })),
  },
  R2: {
    options: days.options,
    rows: readings.map((r) => ({ ...r, high: 26, low: 20 })),
  },
  R3: {
    options: { ...pair, unit: 4 },
    rows: pairs.map((r) => ({ ...r, target: 50 })),
  },
  R4: {
    options: axes,
    rows: points.map((r) => ({ ...r, target: 30, xHigh: 6, xLow: 2 })),
  },
  R5: {
    options: days.options,
    rows: readings.map((r, i) => ({
      ...r,
      coverage: i < 8 ? null : 0.9,
      high: i < 8 ? null : r.value + 4,
      low: i < 8 ? null : r.value - 4,
    })),
  },
  R6: {
    options: { format: "integer", unitNote: "Adults, %" },
    rows: [
      { coverage: 0.95, estimate: 6, high: 8, label: "East", low: 4 },
      { coverage: 0.95, estimate: 11, high: 15, label: "West", low: 7 },
    ],
  },
};
