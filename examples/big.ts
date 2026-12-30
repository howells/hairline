const links = [
  { source: "Leeds", target: "York", weight: 21 },
  { source: "Leeds", target: "Hull", weight: 13 },
  { source: "Bath", target: "Bristol", weight: 31 },
  { source: "Bath", target: "Exeter", weight: 11 },
  { source: "Leeds", target: "Bath", weight: 7 },
  { source: "Hull", target: "Exeter", weight: 4 },
  { source: "Norwich", target: "Ipswich", weight: 19 },
  { source: "Norwich", target: "Ely", weight: 17 },
  { source: "Norwich", target: "Leeds", weight: 9 },
  { source: "Norwich", target: "Bath", weight: 6 },
  { source: "York", target: "Ely", weight: 5 },
];

const nodes = [
  { id: "Leeds", group: "North", size: 50 },
  { id: "York", group: "North", size: 26 },
  { id: "Hull", group: "North", size: 17 },
  { id: "Bath", group: "West", size: 55 },
  { id: "Bristol", group: "West", size: 31 },
  { id: "Exeter", group: "West", size: 15 },
  { id: "Norwich", group: "East", size: 51 },
  { id: "Ipswich", group: "East", size: 19 },
  { id: "Ely", group: "East", size: 22 },
];

export const bigExamples = {
  "circular-bead-graph": {
    data: { nodes, links },
    sizeUnit: "Journeys",
    linkUnit: "Trips",
  },
  "force-galaxy": {
    data: {
      nodes: nodes.map((n) => ({
        id: n.id,
        domain: n.group,
        hub: ["Leeds", "Bath", "Norwich"].includes(n.id),
        volume: n.size,
      })),
      links,
    },
    unit: "Journeys",
    selected: "Bath",
  },
  "thread-triptych": {
    headings: ["Material", "Process", "Use"],
    data: {
      columns: [
        ["Oak", "Ash", "Clay"],
        ["Turned", "Sawn", "Fired"],
        ["Chair", "Table", "Bowl"],
      ],
      paths: [
        { id: "A", stops: ["Oak", "Sawn", "Chair"] },
        { id: "B", stops: ["Ash", "Turned", "Bowl"] },
        { id: "C", stops: ["Clay", "Fired", "Bowl"] },
        { id: "D", stops: ["Oak", "Turned", "Table"] },
        { id: "E", stops: ["Ash", "Sawn", "Table"] },
      ],
    },
  },
};
