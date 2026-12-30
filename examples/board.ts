export const boardExamples = {
  dumbbell: {
    ends: ["Before", "After"],
    rows: [
      { after: 29, before: 24, name: "North" },
      { after: 27, before: 30, name: "South" },
    ],
    title: "Travel time",
    unit: "minutes",
  },
  "h-bars": {
    rows: [
      { name: "North", value: 34 },
      { name: "South", value: 22 },
      { name: "West", value: 16 },
    ],
    title: "Output by region",
    unitNote: "GWh",
  },
  heatmap: {
    rows: [
      {
        name: "Monday",
        values: [
          4, 3, 3, 3, 4, 6, 10, 15, 18, 20, 21, 22, 23, 22, 21, 20, 21, 23, 24,
          22, 18, 14, 10, 7,
        ],
      },
      {
        name: "Tuesday",
        values: [
          5, 4, 3, 3, 4, 7, 11, 16, 19, 21, 22, 23, 24, 23, 22, 21, 22, 24, 25,
          23, 19, 15, 11, 8,
        ],
      },
    ],
    threshold: 20,
    title: "Hourly demand",
    unitNote: "GWh",
  },
  "monthly-bars": {
    dates: ["2024-01-01", "2024-02-01", "2024-03-01"],
    diverging: true,
    series: [{ name: "Change", values: [3, -2, 4] }],
    title: "Monthly change",
    unitNote: "%",
  },
  sankey: {
    links: [
      { source: "applied", target: "reviewed", value: 100 },
      { source: "reviewed", target: "accepted", value: 60 },
      { source: "reviewed", target: "declined", value: 40 },
    ],
    nodes: [
      { id: "applied", label: "Applied", stage: 0 },
      { id: "reviewed", label: "Reviewed", stage: 1 },
      { id: "accepted", label: "Accepted", stage: 2 },
      { alert: true, id: "declined", label: "Declined", stage: 2 },
    ],
    stages: ["Applied", "Reviewed", "Accepted"],
    title: "Applications",
  },
  scatter: {
    groups: { filled: "Weekday", hollow: "Weekend" },
    limit: 20,
    points: [
      { group: "filled", x: 20, y: 14 },
      { group: "filled", x: 30, y: 21 },
      { group: "hollow", x: 15, y: 9 },
    ],
    title: "Demand and emissions",
    xTitle: "Demand (GWh)",
    yTitle: "Emissions (tonnes)",
  },
  "spark-grid": {
    cells: [
      {
        data: [
          { date: "2024-01-01", value: 20 },
          { date: "2024-02-01", value: 24 },
          { date: "2024-03-01", value: 22 },
        ],
        kind: "line",
        title: "Demand (GWh)",
      },
      {
        data: [
          { date: "2024-01-01", value: 2 },
          { date: "2024-02-01", value: -1 },
          { date: "2024-03-01", value: 3 },
        ],
        kind: "diverging",
        title: "Change (%)",
      },
    ],
    title: "Operations",
  },
  "stacked-area": {
    dates: ["2024-01-01", "2024-02-01", "2024-03-01"],
    layers: [
      { name: "Wind", values: [12, 15, 14] },
      { name: "Solar", values: [3, 4, 7] },
    ],
    title: "Generation mix",
    unitNote: "GWh",
  },
  "station-strip": {
    stations: [
      { group: "North", name: "A", value: 12 },
      { group: "North", name: "B", value: 16 },
      { group: "South", name: "C", value: 20 },
      { group: "South", name: "D", value: 25 },
    ],
    title: "Travel times",
    unitNote: "minutes",
  },
  "time-lines": {
    fill: "gap",
    series: [
      {
        data: [
          { date: "2024-01-01", value: 42 },
          { date: "2024-02-01", value: 38 },
          { date: "2024-03-01", value: 34 },
        ],
        name: "This year",
      },
      {
        data: [
          { date: "2024-01-01", value: 39 },
          { date: "2024-02-01", value: 36 },
          { date: "2024-03-01", value: 35 },
        ],
        name: "Last year",
      },
    ],
    title: "Energy demand",
    unitNote: "GWh",
  },
};
