export const lupiExamples = {
  "arc-matrix": {
    data: {
      cols: ["2024", "2025"],
      rows: ["North", "South"],
      values: [
        [4, 8],
        [3, 5],
      ],
    },
    noun: "hectares",
  },
  "ballot-tally": {
    data: [
      { label: "Walk", value: 12 },
      { label: "Cycle", value: 8 },
    ],
    noun: "people",
    total: 20,
  },
  "barcode-lollipop": {
    data: [
      { date: "2026-01-01", low: -0.2, value: 2.1 },
      { date: "2026-01-02", low: 0.1, value: 2.4 },
    ],
    ends: ["High", "Low"],
    unit: "m",
  },
  "brand-spectrum": {
    competitors: ["B", "C"],
    data: [
      {
        label: "Height",
        left: "Low",
        others: [0.5, 0.3],
        range: ["0 m", "100 m"],
        right: "High",
        us: 0.8,
      },
    ],
    us: "A",
  },
  "bubble-almanac": {
    coreName: "Yield",
    coreUnit: "t/ha",
    data: [
      { category: "North", core: 2, value: 4, year: 2024 },
      { category: "North", core: 3, value: 5, year: 2025 },
      { category: "South", core: 1, value: 3, year: 2024 },
      { category: "South", core: 2, flag: true, value: 2, year: 2025 },
    ],
    flagLabel: "Fell",
    noun: "tonnes",
  },
  "calendar-heat": {
    data: [
      { date: "2026-01-01", value: 4 },
      { date: "2026-01-02", value: 6 },
      { date: "2026-01-03", value: 3 },
    ],
    unit: "visits",
  },
  "cluster-field": {
    data: {
      clusters: [
        { at: [0, 0], id: "a", label: "North", members: [4, 8] },
        { at: [200, 0], id: "b", label: "South", members: [3, 6] },
      ],
      links: [["a", "b"]],
    },
    sizeNoun: "ha",
  },
  "dot-cascade": {
    data: [
      { label: "A", value: 10 },
      { label: "B", value: 20 },
    ],
    noun: "visits",
    unit: 2,
  },
  "dotty-matrix": {
    cellLabels: ["Q1", "Q2", "Q3", "Q4"],
    data: [
      { label: "North", values: [1, 3, 2, 4] },
      { label: "South", values: [2, 1, 4, 3] },
    ],
    noun: "years",
  },
  "hourglass-stream": {
    data: [
      { label: "Started", value: 100 },
      { label: "Continued", value: 65 },
      { label: "Finished", value: 40 },
    ],
    shareLabel: "Of the previous stage",
  },
  "hundred-field": {
    data: [
      { label: "North", value: 12 },
      { label: "South", value: 8 },
    ],
    unit: "people",
  },
  "launch-fan": {
    data: [
      { launch: 1, name: "North", size: 12, weekly: [5, 8, 12] },
      { launch: 2, name: "South", size: 9, weekly: [4, 9] },
    ],
    periods: 4,
    unit: "week",
    unitNote: "Readings per week",
  },
  "matrix-heat": {
    axes: ["First", "Second"],
    data: {
      rows: ["A", "B"],
      values: [
        [null, 4],
        [4, null],
      ],
    },
    thresholds: [2, 4, 6, 8],
    unitNote: "Number of pairs",
  },
  "parallel-coordinates": {
    data: {
      axes: [
        { domain: [0, 10], key: "height", label: "Height", unit: "m" },
        { domain: [0, 20], key: "age", label: "Age", unit: " years" },
        { domain: [0, 5], key: "width", label: "Width", unit: "m" },
      ],
      rows: [
        { name: "A", values: { age: 10, height: 5, width: 2 } },
        { name: "B", values: { age: 15, height: 8, width: 4 } },
      ],
    },
    nouns: "trees",
  },
  "radial-convergence": {
    data: [
      { id: "A", theme: "Red" },
      { id: "B", theme: "Blue" },
      { id: "C", theme: "Red" },
    ],
    noun: "item",
    nouns: "items",
  },
  "radial-patchwork": {
    data: [
      { hour: 9, id: "a", label: "First", minutes: 45, size: 4 },
      {
        flagged: true,
        hour: 12,
        id: "b",
        label: "Second",
        minutes: 30,
        size: 6,
      },
    ],
    noun: "event",
    zone: "UTC",
  },
  ridgeline: {
    bandwidth: 1,
    data: [
      { label: "North", values: [1, 2, 3, 4, 5] },
      { label: "South", values: [2, 3, 4, 5, 6] },
    ],
    domain: [0, 7],
    unitNote: "Temperature in °C",
  },
  "trend-lineage": {
    data: [
      { name: "North", reworked: [2005], shipped: 2000 },
      { name: "South", retired: 2010, shipped: 2002 },
    ],
    years: [2000, 2020],
  },
  "type-colonnade": {
    data: [
      { name: "One", owner: "North" },
      { name: "Two", owner: "North" },
      { name: "Three", owner: "South" },
    ],
    ownerNoun: "owners",
    unit: "items",
  },
};
