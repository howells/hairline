import type { z } from "zod";

import gallery from "../../gallery/charts.json";
import type { ChartEntry, Job } from "../registry";
import { validate } from "../validate";
import { basicsSchemas } from "./basics";
import { bigSchemas } from "./big";
import { boardSchemas } from "./board";
import { formsSchemas } from "./forms";
import { glanceSchemas } from "./glance";
import { lupiSchemas } from "./lupi";
import { mapsSchemas } from "./maps";

const schemas = {
  ...basicsSchemas,
  ...bigSchemas,
  ...boardSchemas,
  ...formsSchemas,
  ...glanceSchemas,
  ...lupiSchemas,
  ...mapsSchemas,
};

export type GalleryKind = keyof typeof schemas;

export type Input<K extends GalleryKind> = z.output<(typeof schemas)[K]>;

type Entries = { [K in GalleryKind]: ChartEntry<Input<K>, K> };

// The gallery separates timing from change and trees from other parts of a whole.
// Keep the same job vocabulary for every MCP client.
const jobs = {
  change: ["change-over-time"],
  compare: ["magnitude"],
  composition: ["part-to-whole"],
  deviation: ["deviation"],
  distribution: ["distribution"],
  flow: ["flow"],
  geography: ["spatial"],
  hierarchy: ["part-to-whole"],
  interval: ["distribution", "deviation"],
  network: ["flow", "correlation"],
  relationship: ["correlation"],
  timing: ["change-over-time"],
} satisfies Record<string, readonly [Job, ...Job[]]>;

const jobFor = (key: string): readonly Job[] => {
  const matches = Object.entries(jobs).find(([name]) => name === key);

  if (matches === undefined) {
    throw new Error(`Missing vocabulary job for ${key}`);
  }

  return matches[1];
};

const series: Partial<Record<GalleryKind, [number, number]>> = {
  "area-difference": [2, 2],
  "arrow-plot": [2, 2],
  "bar-race": [2, 8],
  dumbbell: [2, 2],
  facets: [2, 12],
  "feature-rank": [2, 12],
  "hatched-stack": [2, 4],
  "monthly-bars": [1, 4],
  "paired-rungs": [2, 2],
  pyramid: [2, 2],
  "rainfall-dual-area": [2, 2],
  "rank-strip": [2, 12],
  "revenue-by-plan": [2, 2],
  "stacked-area": [1, 5],
  "stacked-rungs": [2, 6],
  "stream-ribbon": [2, 16],
  "time-lines": [1, 12],
};

// A single dashboard preset can be more restrictive than its drawing.
const conditions: Partial<Record<GalleryKind, string>> = {
  "time-lines":
    "Use the same dates and unit for all series. Signed values are valid. Avoid a filled area if zero is not a meaningful baseline.",
  "monthly-bars":
    "Stack only additive nonnegative amounts. Use one series for a numeric plan or for signed changes with diverging enabled.",
};

const details = (kind: GalleryKind): ChartEntry<unknown, GalleryKind> => {
  const examples = gallery.filter((row) => row.kind === kind);
  const [first] = examples;

  if (first === undefined) {
    throw new Error(`Missing chart guidance for ${kind}`);
  }

  const [min, max] = series[kind] ?? [1, 1];
  const schema = schemas[kind];
  const work = new Set(examples.flatMap((row) => jobFor(row.job)));

  if (
    first.shape === "ranks" ||
    kind === "feature-rank" ||
    kind === "bar-race"
  ) {
    work.add("ranking");
  }

  const [primary, ...rest] = work;

  if (primary === undefined) {
    throw new Error(`Missing job for ${kind}`);
  }

  return {
    kind,
    schema,
    component: first.component,
    jobs: [primary, ...rest],
    limits: {
      categories: { min: first.minRows, max: first.maxRows },
      series: { min, max },
    },
    dataShape:
      kind === "facets"
        ? "Use mark area for ISO dates or bars for categories. Supply labels once, then data with a name and aligned values per panel."
        : first.input,
    whenToUse: first.question,
    whenNotToUse: conditions[kind] ?? first.values,
    validate: (input) => validate<unknown>(schema, input),
  };
};

export const galleryKinds = Object.keys(schemas).filter(
  (key): key is GalleryKind => Object.hasOwn(schemas, key)
);

const complete = (
  entries: Record<string, ChartEntry<unknown, GalleryKind>>
): entries is Entries =>
  galleryKinds.every(
    (kind) =>
      entries[kind]?.kind === kind && entries[kind].schema === schemas[kind]
  );

const entries = Object.fromEntries(
  galleryKinds.map((kind) => [kind, details(kind)])
);

if (!complete(entries)) {
  throw new Error("Each chart must use its own payload schema.");
}

export const catalogue: Entries = entries;
