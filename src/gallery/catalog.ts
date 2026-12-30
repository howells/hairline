import catalog from "./charts.json";
import kit from "./kit.json";

export const jobs = {
  change: "Change over time",
  compare: "Compare sizes",
  composition: "Parts of a whole",
  deviation: "Against a reference",
  distribution: "Distribution",
  flow: "Flow",
  geography: "Geography",
  hierarchy: "Hierarchy",
  interval: "Ranges",
  network: "Connections",
  relationship: "Relationship",
  timing: "Timing",
};

export const shapes = {
  bins: "Binned counts",
  categories: "Categories",
  changes: "Contributions to a change",
  coordinates: "Coordinates",
  dates: "Dates",
  events: "Events",
  feed: "Live readings",
  flows: "Flows",
  groups: "Groups",
  intervals: "Intervals",
  matrix: "Grid",
  network: "Nodes and links",
  ohlc: "Open, high, low, close",
  pairs: "Pairs",
  panels: "Panels",
  parts: "Parts of a whole",
  paths: "Paths",
  ranks: "Ranks",
  regions: "Regions",
  series: "Series",
  stages: "Stages",
  summary: "Summary statistics",
  target: "Values and targets",
  tree: "Hierarchy",
};

export const routes = {
  internal: "Gallery only",
  "kit-composition": "Kit composition",
  react: "React component",
  registry: "Registered type",
};

export const roles = [
  "layout",
  "scale",
  "axis",
  "mark",
  "texture",
  "type",
  "key",
  "interaction",
  "motion",
];

export type Field = "job" | "shape" | "route";

export type Filters = Partial<Record<Field, string>> & { rows?: number };

// Maps and wrapper examples require a React author even when the same
// underlying marks also appear in a registered drawing.
export const buildRoute = (entry: (typeof catalog)[number]) =>
  entry.route === "maps" || entry.route === "registry-wrapper"
    ? "react"
    : entry.route;

export const browse = (filter: Filters) =>
  catalog.filter(
    (entry) =>
      (filter.job === undefined || entry.job === filter.job) &&
      (filter.shape === undefined || entry.shape === filter.shape) &&
      (filter.route === undefined || buildRoute(entry) === filter.route) &&
      (filter.rows === undefined ||
        (entry.maxRows !== undefined &&
          filter.rows >= 1 &&
          filter.rows <= entry.maxRows))
  );

export const partsFor = (role: string) =>
  kit.filter((group) => group.role === role);

export const optionsFor = (field: Field, filter: Filters) => {
  const entries = browse({ ...filter, [field]: undefined });
  const counts = new Map<string, number>();

  for (const entry of entries) {
    const value = field === "route" ? buildRoute(entry) : entry[field];
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }

  const choices = { job: jobs, route: routes, shape: shapes };

  return Object.entries(choices[field]).map(([value, label]) => ({
    count: counts.get(value) ?? 0,
    label,
    value,
  }));
};
