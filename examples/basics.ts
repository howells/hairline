export const basicsExamples = {
  "tick-donut": {
    data: [
      { label: "Wind", value: 38 },
      { label: "Solar", value: 17 },
      { label: "Hydro", value: 45 },
    ],
    unit: "GWh",
  },
  "tick-rows": {
    data: [
      { label: "Ferry", value: 21 },
      { label: "Rail", value: 14 },
      { label: "Bus", value: 9 },
    ],
    unitNote: "Departures per day",
  },
  "paired-rungs": {
    data: [
      { label: "East", previous: 18, current: 12 },
      { label: "West", previous: 14, current: 26 },
      { label: "South", previous: 8, current: 9 },
    ],
    periods: ["2024", "2025"],
    unitNote: "New homes",
  },
  "stacked-rungs": {
    data: [
      { label: "May", parts: [7, 5, 1] },
      { label: "Jun", parts: [11, 3, 3] },
      { label: "Jul", parts: [5, 9, 2] },
    ],
    series: ["Day", "Night", "Weekend"],
    unitNote: "Shifts worked",
  },
  "rung-waterfall": {
    data: [
      { label: "Start", value: 24, total: true },
      { label: "Hires", value: 14 },
      { label: "Exits", value: -6 },
      { label: "End", total: true },
    ],
    unitNote: "Staff",
  },
  "dot-heat": {
    data: {
      columns: ["09", "11", "13", "15", "17"],
      rows: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      values: [
        [2, 4, 10, 3, 1],
        [6, 5, 7, 4, 1],
        [1, 2, 3, 8, 5],
        [4, 3, 9, 6, 2],
        [2, 4, 5, 6, 3],
      ],
    },
    unitNote: "Calls by hour",
  },
  "tick-gauge": { data: { target: 250, value: 166 }, unitNote: "Seats booked" },
  "nested-treemap": {
    data: [
      {
        name: "Fruit",
        children: [
          { name: "Apples", value: 12 },
          { name: "Pears", value: 7 },
        ],
      },
      {
        name: "Grain",
        children: [
          { name: "Wheat", value: 36 },
          { name: "Barley", value: 15 },
        ],
      },
    ],
    unitNote: "Hectares planted",
  },
  "rung-histogram": {
    data: [1, 7, 19, 12, 6, 3, 1].map((count, i) => ({
      x0: i * 5,
      x1: i * 5 + 5,
      count,
    })),
    unitNote: "Wait in minutes · One rung per visit",
  },
  "tick-box": {
    data: [
      {
        label: "Oak",
        min: 10,
        q1: 17,
        median: 21,
        q3: 28,
        max: 40,
        outliers: [51],
      },
      { label: "Ash", min: 5, q1: 9, median: 15, q3: 21, max: 22 },
      { label: "Elm", min: 14, q1: 23, median: 25, q3: 31, max: 35 },
    ],
    unitNote: "Height in metres",
  },
  "stream-ribbon": {
    data: {
      dates: [
        "2025-01-01",
        "2025-02-01",
        "2025-03-01",
        "2025-04-01",
        "2025-05-01",
        "2025-06-01",
      ],
      series: [
        { name: "North", values: [8, 12, 17, 14, 9, 10] },
        { name: "Coast", values: [4, 3, 2, 11, 13, 16] },
        { name: "City", values: [9, 10, 7, 4, 7, 6] },
      ],
    },
    unitNote: "Overnight stays · Thousands",
  },
  candlestick: {
    data: [
      { date: "2025-06-02", open: 24, high: 28, low: 23, close: 26 },
      { date: "2025-06-03", open: 26, high: 27, low: 21, close: 22 },
      { date: "2025-06-04", open: 23, high: 25, low: 20, close: 25 },
      { date: "2025-06-05", open: 25, high: 29, low: 25, close: 28 },
      { date: "2025-06-06", open: 28, high: 32, low: 24, close: 25 },
    ],
    unit: "GBP",
  },
  facets: {
    mark: "bars",
    labels: ["Q1", "Q2", "Q3", "Q4"],
    data: [
      { name: "Wind", values: [23, 15, 12, 26] },
      { name: "Solar", values: [3, 12, 14, 2] },
      { name: "Hydro", values: [10, 7, 6, 9] },
    ],
    unitNote: "Quarterly generation · TWh",
  },
};
