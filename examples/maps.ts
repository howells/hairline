export const mapsExamples = {
  "us-choropleth": {
    data: [
      { state: "CA", value: 38 },
      { state: "OR", value: 49 },
      { state: "WA", value: 72 },
      { state: "ID", value: 53 },
      { state: "NV", value: 21 },
      { state: "AZ", value: 17 },
      { state: "UT", value: 34 },
    ],
    unit: "Sites per million",
    thresholds: [20, 30, 40, 60],
    emptyLabel: "No data",
  },
  "world-choropleth": {
    data: [
      { country: "Brazil", code: "BR", value: 38 },
      { country: "Canada", code: "CA", value: 49 },
      { country: "Australia", code: "AU", value: 72 },
      { country: "France", code: "FR", value: 53 },
      { country: "Japan", code: "JP", value: 21 },
      { country: "India", code: "IN", value: 17 },
      { country: "South Africa", code: "ZA", value: 34 },
    ],
    unit: "Sites per million",
    thresholds: [20, 30, 40, 60],
    emptyLabel: "No data",
  },
};
