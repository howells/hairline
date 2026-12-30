// G6, G7, G11, G22, G23 and B1-B5: networks, trees and flows.
import { z } from "zod";

import { CircularGraph as BeadGraph } from "../charts/big/circular-graph";
import { ForceGalaxy } from "../charts/big/force-galaxy";
import { ThreadTriptych } from "../charts/big/thread-triptych";
import { AggregateSankey } from "../charts/glance/aggregate-sankey";
import { CircularGraph } from "../charts/glance/circular-graph";
import { ForceGraph } from "../charts/glance/force-graph";
import { TreeLR } from "../charts/glance/tree-lr";
import type { TreeDatum } from "../charts/glance/tree-lr.data";
import { insist, label, quantity, recipe, unique } from "./recipe";
import type { Ink } from "./recipe";
import {
  emphasisIn,
  grid,
  links,
  network,
  selectedName,
  table,
  short,
  wholeOf,
  within,
} from "./shape";

const LINKS =
  "Rows: source, target, value (positive link), sourceValue, targetValue (node sizes, the same on every row for a node). Names up to 32 characters, one row per unordered pair.";

const forceGraph = (selected: boolean) =>
  recipe(
    `${LINKS} 3-9 connected nodes; exactly one largest node, drawn as the hub. options.unitNote gives node and link units.${selected ? " options.emphasis: required node to select." : ""}`,
    links(2, 14),
    selected ? ["emphasis"] : [],
    (rows, ink) => {
      const g = network(rows, 9);
      const peak = Math.max(...g.nodes.map((n) => n.value));
      const hubs = g.nodes.filter((n) => n.value === peak);
      insist(peak > 0 && hubs.length === 1, "One node must be the largest.");

      const reached = new Set([hubs[0].id]);

      for (const _pass of g.nodes) {
        for (const l of g.links) {
          if (reached.has(l.source) || reached.has(l.target)) {
            reached.add(l.source).add(l.target);
          }
        }
      }

      insist(reached.size === g.nodes.length, "Every node must reach the hub.");

      return (
        <ForceGraph
          {...g}
          format={ink.format}
          height={ink.height}
          selected={
            selected
              ? selectedName(
                  g.nodes.map((n) => n.id),
                  ink
                )
              : undefined
          }
        />
      );
    }
  );

const beadRows = table(
  {
    source: label,
    sourceGroup: label,
    sourceValue: quantity,
    target: label,
    targetGroup: label,
    targetValue: quantity,
    value: z.number().positive(),
  },
  3,
  150
);

const beadGraph = (selected: boolean) =>
  recipe(
    `${LINKS} Also sourceGroup, targetGroup. 3-60 nodes in 2-8 groups, at most 150 links. options.unitNote gives node and link units.${selected ? " options.emphasis: required node to select." : ""}`,
    beadRows,
    selected ? ["emphasis"] : [],
    (rows, ink) => {
      const g = network(
        rows.map(({ sourceGroup: _s, targetGroup: _t, ...l }) => l),
        60
      );

      const groups = new Map<string, string>();

      for (const l of rows) {
        for (const [id, group] of [
          [l.source, l.sourceGroup],
          [l.target, l.targetGroup],
        ]) {
          insist(
            (groups.get(id) ?? group) === group,
            `Node "${id}" is in two groups.`
          );
          groups.set(id, group);
        }
      }

      within(new Set(groups.values()).size, 2, 8, "groups");
      const ids = g.nodes.map((n) => n.id);

      return (
        <BeadGraph
          data={{
            links: rows.map((l) => ({
              source: l.source,
              target: l.target,
              weight: l.value,
            })),
            nodes: g.nodes.map((n) => ({
              group: groups.get(n.id) ?? "",
              id: n.id,
              size: n.value,
            })),
          }}
          format={ink.format}
          height={ink.height}
          selected={selected ? selectedName(ids, ink) : undefined}
        />
      );
    }
  );

const flag = z.union([z.literal(0), z.literal(1)]);

const galaxyRows = table(
  {
    source: label,
    sourceGroup: label,
    sourceHub: flag,
    sourceValue: quantity,
    target: label,
    targetGroup: label,
    targetHub: flag,
    targetValue: quantity,
    value: z.number().positive(),
  },
  3,
  140
);

const galaxy = (selected: boolean) =>
  recipe(
    `${LINKS} Also sourceGroup, targetGroup, sourceHub, targetHub (1 or 0). value is link strength. 2-8 groups with exactly one hub each, at most 80 nodes. options.unitNote defines size and strength.${selected ? " options.emphasis: required hub to select." : ""}`,
    galaxyRows,
    selected ? ["emphasis"] : [],
    (rows, ink) => {
      const g = network(
        rows.map((l) => ({
          source: l.source,
          sourceValue: l.sourceValue,
          target: l.target,
          targetValue: l.targetValue,
          value: l.value,
        })),
        80
      );

      const facts = new Map<string, { domain: string; hub: boolean }>();

      for (const l of rows) {
        for (const [id, domain, hub] of [
          [l.source, l.sourceGroup, l.sourceHub === 1],
          [l.target, l.targetGroup, l.targetHub === 1],
        ] as const) {
          const known = facts.get(id);
          insist(
            known === undefined ||
              (known.domain === domain && known.hub === hub),
            `Node "${id}" changes group or hub flag.`
          );
          facts.set(id, { domain, hub });
        }
      }

      const domains = new Set([...facts.values()].map((f) => f.domain));
      const hubs = [...facts].filter(([, f]) => f.hub);
      within(domains.size, 2, 8, "groups");
      insist(
        hubs.length === domains.size &&
          new Set(hubs.map(([, f]) => f.domain)).size === domains.size,
        "Every group needs exactly one hub."
      );

      return (
        <ForceGalaxy
          data={{
            links: rows.map((l) => ({
              source: l.source,
              target: l.target,
              weight: l.value,
            })),
            nodes: g.nodes.map((n) => ({
              domain: facts.get(n.id)?.domain ?? "",
              hub: facts.get(n.id)?.hub,
              id: n.id,
              volume: n.value,
            })),
          }}
          format={ink.format}
          height={ink.height}
          selected={
            selected
              ? selectedName(
                  hubs.map(([id]) => id),
                  ink
                )
              : undefined
          }
        />
      );
    }
  );

const treeOf = (rows: { source: string; target: string }[]): TreeDatum => {
  unique(rows.map((r) => r.target));
  const targets = new Set(rows.map((r) => r.target));

  const roots = [...new Set(rows.map((r) => r.source))].filter(
    (s) => !targets.has(s)
  );

  insist(roots.length === 1, "The tree needs exactly one root.");

  let seen = 0;
  let leaves = 0;

  const build = (name: string, depth: number): TreeDatum => {
    insist(depth <= 3, "Use at most three levels below the root.");
    const children = rows.filter((r) => r.source === name);
    seen += children.length;
    leaves += children.length === 0 ? 1 : 0;

    return children.length === 0
      ? { name }
      : { children: children.map((c) => build(c.target, depth + 1)), name };
  };

  const root = build(roots[0], 0);
  insist(seen === rows.length, "Every row must descend from the root.");
  within(leaves, 2, 16, "leaves");

  return root;
};

const triptychRows = table({ column: short, label: short, row: label }, 6, 160);

const thread = (
  rows: { column: string; label: string; row: string }[],
  ink: Ink
) => {
  const matrix = grid(
    rows.map((r) => ({ column: r.column, row: r.row, value: r.label }))
  );

  within(matrix.cols.length, 3, 4, "levels");
  within(matrix.rows.length, 3, 40, "paths");

  const columns = matrix.cols.map((_, c) => [
    ...new Set(matrix.values.map((stops) => stops[c])),
  ]);

  within(Math.max(...columns.map((c) => c.length)), 1, 16, "names in a level");

  for (let c = 0; c < matrix.cols.length - 1; c += 1) {
    const next = new Map<string, string>();

    for (const stops of matrix.values) {
      insist(
        (next.get(stops[c]) ?? stops[c + 1]) === stops[c + 1],
        `"${stops[c]}" leads to two names at the next level.`
      );
      next.set(stops[c], stops[c + 1]);
    }
  }

  return (
    <ThreadTriptych
      data={{
        columns,
        paths: matrix.rows.map((id, i) => ({ id, stops: matrix.values[i] })),
      }}
      headings={matrix.cols}
      height={ink.height}
    />
  );
};

export const networks = {
  B1: beadGraph(false),
  B2: galaxy(false),
  B3: recipe(
    "Rows: row (path id), column (level heading, in level order), label (category at that level). Every path has every level; 3-4 levels, 3-40 paths, at most 16 names a level, and each name leads to only one name at the next level.",
    triptychRows,
    [],
    thread
  ),
  B4: beadGraph(true),
  B5: galaxy(true),
  G11: forceGraph(false),
  G22: recipe(
    "Rows: source, target, value (positive, additive, one row per pair; names up to 14). At most 5 sources and 5 targets. options.unit: grand total of all flows, which the rows must add to. options.emphasis: source to ink.",
    table(
      { source: short, target: short, value: z.number().positive() },
      2,
      25
    ),
    ["emphasis", "unit"],
    (rows, ink) => {
      const sources = [...new Set(rows.map((r) => r.source))];
      const targets = [...new Set(rows.map((r) => r.target))];
      within(sources.length, 1, 5, "sources");
      within(targets.length, 2, 5, "targets");
      unique(rows.map((r) => JSON.stringify([r.source, r.target])));
      wholeOf(
        rows.map((r) => r.value),
        ink
      );
      insist(
        rows.every((r) => r.value >= (ink.unit ?? 0) * 0.01),
        "A flow under 1% of the total cannot be seen; group it."
      );
      const i = emphasisIn(sources, ink);

      return (
        <AggregateSankey
          data={{
            flows: rows.map((r) => ({
              from: r.source,
              to: r.target,
              value: r.value,
            })),
            sources,
            targets,
          }}
          format={ink.format}
          height={ink.height}
          highlight={i === undefined ? undefined : sources[i]}
        />
      );
    }
  ),
  G23: forceGraph(true),
  G6: recipe(
    `${LINKS} value is the two-way total. 3-8 nodes, names up to 32. options.emphasis: node to ink.`,
    links(2, 16),
    ["emphasis"],
    (rows, ink) => {
      const g = network(rows, 8);
      insist(
        g.nodes.some((n) => n.value > 0),
        "Some node needs a size above zero."
      );

      const i = emphasisIn(
        g.nodes.map((n) => n.id),
        ink
      );

      return (
        <CircularGraph
          {...g}
          format={ink.format}
          height={ink.height}
          highlight={i === undefined ? undefined : g.nodes[i].id}
        />
      );
    }
  ),
  G7: recipe(
    "Rows: source (parent), target (child); names up to 14 and unique in the tree. One root, at most 3 levels below it, 2-16 leaves. options.emphasis: top-level branch to ink.",
    table({ source: short, target: short }, 2, 30),
    ["emphasis"],
    (rows, ink) => {
      const data = treeOf(rows);
      const branches = (data.children ?? []).map((c) => c.name);
      const i = emphasisIn(branches, ink);

      return (
        <TreeLR
          data={data}
          height={ink.height}
          highlight={i === undefined ? undefined : branches[i]}
        />
      );
    }
  ),
};
