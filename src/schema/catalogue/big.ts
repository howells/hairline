import { z } from "zod";

import { amount, distinct, format, frame, name, positive } from "./fields";

const node = z.strictObject({ id: name, group: name, size: amount });

const star = z.strictObject({
  id: name,
  domain: name,
  volume: amount,
  hub: z.boolean().optional(),
});

const edge = z.strictObject({ source: name, target: name, weight: positive });

const selected = name
  .optional()
  .describe("ID to focus, showing its connections.");

const connected = (p: {
  data: {
    nodes: { id: string }[];
    links: { source: string; target: string }[];
  };
  selected?: string;
  highlight?: string | string[];
}) => {
  const ids = new Set(p.data.nodes.map((n) => n.id));

  const pairs = p.data.links.map((l) =>
    JSON.stringify([l.source, l.target].toSorted())
  );

  return (
    ids.size === p.data.nodes.length &&
    distinct(pairs) &&
    (p.selected === undefined || ids.has(p.selected)) &&
    (p.highlight === undefined ||
      [p.highlight].flat().every((id) => ids.has(id))) &&
    p.data.links.every(
      (e) => e.source !== e.target && ids.has(e.source) && ids.has(e.target)
    )
  );
};

const networkError =
  "Name each node once. Use existing IDs and one link per distinct pair of nodes.";

const galaxy = z
  .strictObject({
    nodes: z.array(star).min(2).max(350),
    links: z
      .array(edge.extend({ weight: positive.optional() }))
      .min(1)
      .max(1200),
  })
  .refine((d) => {
    const hubs = d.nodes.flatMap((n) => (n.hub === true ? [n.domain] : []));
    const domains = new Set(hubs);

    return (
      domains.size === hubs.length &&
      d.nodes.every((n) => domains.has(n.domain))
    );
  }, "Give each domain exactly one hub.");

const stopNames = z
  .array(name)
  .min(1)
  .max(64)
  .refine(distinct, "Use distinct categories per column.");

const paths = z
  .strictObject({
    columns: z.array(stopNames).min(2).max(6),
    paths: z
      .array(z.strictObject({ id: name, stops: z.array(name).min(2).max(6) }))
      .min(1)
      .max(240),
  })
  .refine(
    ({ columns, paths: items }) =>
      distinct(items.map((d) => d.id)) &&
      items.every(
        (p) =>
          p.stops.length === columns.length &&
          !p.stops.some((v, i) => !columns[i].includes(v))
      ) &&
      !columns.some(
        (c, i) => c.length !== new Set(items.map((p) => p.stops[i])).size
      ),
    "Give each item a unique ID and one known stop per column. Omit unused stops."
  );

export const bigSchemas = {
  "circular-bead-graph": z
    .strictObject({
      ...frame,
      format,
      selected,
      data: z
        .strictObject({
          nodes: z.array(node).min(2).max(300),
          links: z.array(edge).min(1).max(1200),
        })
        .describe(
          "Named nodes with group and size. Connect pairs by ID and give each link a positive weight."
        ),
      highlight: z
        .union([name, z.array(name).max(12)])
        .optional()
        .describe("Node IDs to label."),
      linkUnit: name.optional().describe("Unit of connection weight."),
      sizeUnit: name.optional().describe("Unit of node size."),
    })
    .refine(connected, networkError),
  "force-galaxy": z
    .strictObject({
      ...frame,
      format,
      selected,
      data: galaxy.describe(
        "Nodes with domain and volume. Set hub on one per domain. Link the nodes by ID."
      ),
      unit: name.optional().describe("Unit of node volume."),
    })
    .refine(connected, networkError),
  "thread-triptych": z
    .strictObject({
      ...frame,
      data: paths.describe(
        "Ordered columns of categories, plus one named path through them per item."
      ),
      headings: z
        .array(name)
        .min(2)
        .max(6)
        .describe("One heading for each column of stops."),
    })
    .refine(
      (p) => p.headings.length === p.data.columns.length,
      "Supply one heading per column."
    ),
};
