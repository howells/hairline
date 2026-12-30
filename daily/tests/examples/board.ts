const exact = (unitNote: string) => ({ format: "exact", unitNote });

const iso = (month: number, day = 1) =>
  new Date(Date.UTC(2024, month, day)).toISOString().slice(0, 10);

const weeks = Array.from({ length: 26 }, (_, i) => iso(0, 1 + i * 7));
const months = Array.from({ length: 12 }, (_, i) => iso(i));

const wave = (i: number, base: number, swing: number, phase = 0) =>
  Math.round(base + swing * Math.sin(i / 3 + phase));

const series = (dates: string[], named: [string, number, number][]) =>
  dates.flatMap((date, i) =>
    named.map(([name, base, swing], k) => ({
      date,
      series: name,
      value: wave(i, base, swing, k),
    }))
  );

const shares = months.flatMap((date, i) => {
  const gas = wave(i, 30, 8);
  const wind = wave(i, 32, 7, 3);

  return [
    { date, series: "Gas", value: gas },
    { date, series: "Wind", value: wind },
    { date, series: "Nuclear", value: 15 },
    { date, series: "Other", value: 85 - gas - wind },
  ];
});

const fuels: [string, number, number, number, number][] = [
  ["Gas", 0, 12, 27, 33],
  ["Wind", 3, 8, 14, 19],
  ["Nuclear", 29, 36, 41, 48],
  ["Hydro", 52, 58, 61, 67],
];

export const boardExamples = {
  D1: {
    options: exact("Gigawatt hours a week"),
    rows: series(weeks, [
      ["Wind", 1600, 600],
      ["Demand", 4200, 500],
    ]),
  },
  D10: {
    options: exact("Change on a year earlier, per cent"),
    rows: weeks.map((date, i) => ({ date, value: wave(i, 12, 45) })),
  },
  D11: {
    options: {
      ...exact("Gigawatt hours a week"),
      labels: ["2023", "2024"],
    },
    rows: weeks.map((date, i) => ({
      after: wave(i, 4100, 500),
      before: wave(i, 4400, 450, 1),
      date,
    })),
  },
  D12: {
    options: exact("Gigawatt hours a week"),
    rows: weeks.map((date, i) => ({ date, value: wave(i, 700, 120) })),
  },
  D13: {
    options: exact("Gas share of generation, per cent"),
    rows: months.map((date, i) => ({
      date,
      target: 20,
      value: wave(i, 28, 11),
    })),
  },
  D14: { options: exact("Share of generation, per cent"), rows: shares },
  D15: {
    options: exact("Weekly readings, units in each title"),
    rows: series(weeks, [
      ["Demand, GWh", 4200, 500],
      ["Wind, GWh", 1600, 600],
      ["Carbon, g/kWh", 160, 50],
    ]),
  },
  D16: {
    options: {
      ...exact("Grams of CO₂ per kilowatt hour"),
      labels: ["Jan 2023", "Dec 2024"],
    },
    rows: [
      { after: 45, before: 62, label: "Scotland" },
      { after: 120, before: 205, label: "North East" },
      { after: 180, before: 240, label: "Midlands" },
      { after: 265, before: 250, label: "South Wales" },
      { after: 170, before: 228, label: "London" },
    ],
  },
  D17: {
    options: exact("Grams of CO₂ per kilowatt hour"),
    rows: ["Scotland", "North", "Midlands", "Wales", "London"].flatMap(
      (row, k) =>
        Array.from({ length: 24 }, (_, column) => ({
          column,
          row,
          value: wave(column, 80 + k * 40, 45),
        }))
    ),
  },
  D18: {
    options: exact("Lowest weekly frequency, hertz"),
    rows: weeks.map((date, i) => ({
      date,
      limit: 49.5,
      value: i === 17 ? 49.28 : wave(i, 70, 6) / 100 + 49,
    })),
  },
  D19: {
    options: exact("Station age in years"),
    rows: fuels.flatMap(([group, ...ages]) =>
      ages.map((value, i) => ({ group, label: `${group} ${i + 1}`, value }))
    ),
  },
  D2: {
    options: exact("Gigawatt hours a week"),
    rows: series(weeks, [
      ["Nuclear", 700, 90],
      ["Gas", 1200, 300],
      ["Imports", 500, 100],
      ["Wind", 1600, 500],
    ]),
  },
  D20: {
    options: exact("Demand index"),
    rows: series(weeks, [
      ["London", 82, 9],
      ["Scotland", 61, 8],
      ["Midlands", 70, 6],
      ["Wales", 40, 7],
      ["North West", 52, 8],
      ["South West", 30, 6],
    ]),
  },
  D3: {
    options: exact("Grams of CO₂ per kilowatt hour"),
    rows: series(weeks, [
      ["Peak", 250, 45],
      ["Mean", 140, 35],
    ]),
  },
  D4: {
    options: exact("Terawatt hours a month"),
    rows: series(months, [
      ["Gas", 8, 3],
      ["Wind", 7, 2],
      ["Nuclear", 4, 1],
      ["Other", 3, 1],
    ]),
  },
  D5: {
    options: exact("Demand, change on the month before, per cent"),
    rows: months.map((date, i) => ({ date, value: wave(i, 0, 12) })),
  },
  D6: {
    options: exact("Terawatt hours in 2024"),
    rows: [
      { label: "Wind", value: 84 },
      { label: "Gas", value: 75 },
      { label: "Nuclear", value: 41 },
      { label: "Imports", value: 33 },
      { label: "Biomass", value: 19 },
      { label: "Solar", value: 14 },
    ],
  },
  D8: {
    options: {
      ...exact("Capacity in megawatts against age in years"),
      emphasis: "Station A",
      labels: ["Age, years", "Capacity, MW"],
    },
    rows: [
      { group: "Fossil", label: "Station A", x: 50, y: 2600 },
      { group: "Fossil", label: "Station B", x: 27, y: 2180 },
      { group: "Fossil", label: "Station C", x: 12, y: 1650 },
      { group: "Not fossil", label: "Station D", x: 29, y: 1200 },
      { group: "Not fossil", label: "Station E", x: 41, y: 1060 },
      { group: "Not fossil", label: "Station F", x: 5, y: 1400 },
    ],
  },
  D9: {
    options: { ...exact("Terawatt hours"), emphasis: "Losses" },
    rows: [
      {
        from: "Supply",
        source: "Gas",
        target: "Power",
        to: "Convert",
        value: 140,
      },
      {
        from: "Supply",
        source: "Wind",
        target: "Power",
        to: "Convert",
        value: 80,
      },
      {
        from: "Convert",
        source: "Power",
        target: "Homes",
        to: "Use",
        value: 90,
      },
      {
        from: "Convert",
        source: "Power",
        target: "Industry",
        to: "Use",
        value: 70,
      },
      {
        from: "Convert",
        source: "Power",
        target: "Losses",
        to: "Use",
        value: 60,
      },
    ],
  },
};
