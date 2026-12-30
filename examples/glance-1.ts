export const glanceExamples1 = {
  "aggregate-sankey": {
    data: {
      flows: [
        {
          from: "Labour",
          to: "Aye",
          value: 234,
        },
        {
          from: "Labour",
          to: "No",
          value: 147,
        },
        {
          from: "Labour",
          to: "Did not vote",
          value: 18,
        },
        {
          from: "Conservative",
          to: "Aye",
          value: 23,
        },
        {
          from: "Conservative",
          to: "No",
          value: 92,
        },
        {
          from: "Conservative",
          to: "Did not vote",
          value: 3,
        },
        {
          from: "Liberal Democrat",
          to: "Aye",
          value: 61,
        },
        {
          from: "Liberal Democrat",
          to: "No",
          value: 11,
        },
        {
          from: "Other",
          to: "Aye",
          value: 12,
        },
        {
          from: "Other",
          to: "No",
          value: 25,
        },
        {
          from: "Other",
          to: "Did not vote",
          value: 21,
        },
      ],
      sources: ["Labour", "Conservative", "Liberal Democrat", "Other"],
      targets: ["Aye", "No", "Did not vote"],
    },
    unit: "MPs",
  },
  "bar-race": {
    data: {
      periods: [
        "2017-18",
        "2018-19",
        "2019-20",
        "2020-21",
        "2021-22",
        "2022-23",
        "2023-24",
        "2024-25",
      ],
      series: [
        {
          label: "Waterloo",
          values: [94.4, 94.2, 86.9, 12.2, 41.4, 57.8, 62.5, 70.4],
        },
        {
          label: "Victoria",
          values: [75, 74.7, 73.6, 13.8, 36.8, 45.6, 50.8, 53.8],
        },
        {
          label: "Liverpool Street",
          values: [67, 69.5, 66, 11.2, 32.2, 80.4, 94.5, 98],
        },
        {
          label: "London Bridge",
          values: [48.5, 61.3, 63.1, 13.8, 33.3, 47.7, 50, 54.7],
        },
        {
          label: "Stratford",
          values: [40.1, 41.2, 41.9, 14, 28.2, 44.1, 56.6, 51.5],
        },
        {
          label: "Paddington",
          values: [36.6, 38.2, 44.9, 6.4, 23.9, 59.2, 66.9, 69.9],
        },
        {
          label: "Euston",
          values: [44.7, 46.1, 44.8, 6.6, 23.1, 31.3, 36.2, 40.2],
        },
        {
          label: "Farringdon",
          values: [12.6, 15.1, 16.5, 2.6, 6.9, 31.5, 46, 50.2],
        },
      ],
    },
  },
  "big-slice": {
    data: [
      {
        intensity: 169.8,
        label: "18–24",
        share: 5_246_523,
      },
      {
        intensity: 156.8,
        label: "25–34",
        share: 8_957_457,
      },
      {
        intensity: 169.8,
        label: "35–44",
        share: 8_996_949,
      },
      {
        intensity: 209.5,
        label: "45–54",
        share: 8_448_639,
      },
      {
        intensity: 242,
        label: "55–64",
        share: 8_815_721,
      },
      {
        intensity: 317.6,
        label: "65–74",
        share: 8_305_762,
      },
      {
        intensity: 334.8,
        label: "75+",
        share: 4_376_563,
      },
    ],
    intensityLabel: "a day",
    noun: "adults",
  },
  "chunky-bars": {
    data: [
      {
        label: "1994",
        value: 158,
      },
      {
        label: "2004",
        value: 233,
      },
      {
        label: "2014",
        value: 337,
      },
      {
        label: "2024",
        value: 477,
      },
    ],
  },
  "circular-graph": {
    links: [
      {
        source: "London",
        target: "South East",
        value: 243,
      },
      {
        source: "East",
        target: "London",
        value: 155,
      },
      {
        source: "South East",
        target: "South West",
        value: 108,
      },
      {
        source: "East",
        target: "South East",
        value: 78,
      },
      {
        source: "London",
        target: "South West",
        value: 66,
      },
      {
        source: "North West",
        target: "Yorkshire",
        value: 65,
      },
      {
        source: "East Midlands",
        target: "West Midlands",
        value: 59,
      },
      {
        source: "London",
        target: "West Midlands",
        value: 55,
      },
      {
        source: "East",
        target: "East Midlands",
        value: 53,
      },
      {
        source: "East Midlands",
        target: "Yorkshire",
        value: 53,
      },
      {
        source: "East Midlands",
        target: "London",
        value: 50,
      },
      {
        source: "East Midlands",
        target: "South East",
        value: 49,
      },
      {
        source: "London",
        target: "North West",
        value: 49,
      },
      {
        source: "North West",
        target: "West Midlands",
        value: 48,
      },
      {
        source: "South East",
        target: "West Midlands",
        value: 44,
      },
      {
        source: "South West",
        target: "West Midlands",
        value: 39,
      },
      {
        source: "London",
        target: "Yorkshire",
        value: 38,
      },
      {
        source: "North West",
        target: "South East",
        value: 35,
      },
      {
        source: "East Midlands",
        target: "North West",
        value: 34,
      },
      {
        source: "North East",
        target: "Yorkshire",
        value: 34,
      },
    ],
    nodes: [
      {
        id: "North East",
        value: 133,
      },
      {
        id: "North West",
        value: 342,
      },
      {
        id: "Yorkshire",
        value: 303,
      },
      {
        id: "East Midlands",
        value: 344,
      },
      {
        id: "West Midlands",
        value: 332,
      },
      {
        id: "East",
        value: 419,
      },
      {
        id: "London",
        value: 709,
      },
      {
        id: "South East",
        value: 636,
      },
      {
        id: "South West",
        value: 357,
      },
    ],
  },
};
