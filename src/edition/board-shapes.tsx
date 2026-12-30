import { z } from "zod";

import { Dumbbell } from "../charts/board/dumbbell";
import { Heatmap } from "../charts/board/heatmap";
import { Sankey } from "../charts/board/sankey";
import { Scatter } from "../charts/board/scatter";
import { SparkGrid } from "../charts/board/spark-grid";
import { StationStrip } from "../charts/board/station-strip";
import { fmtNumber } from "../lib/format";
import {
  axis,
  multi,
  name,
  pivot,
  plate,
  signed,
  timeline,
} from "./board-data";
import { InvalidDrawingError, insist, periods, unique } from "./recipe";

interface Link {
  from: string;
  source: string;
  target: string;
  to: string;
  value: number;
}

/** Each node's column: the longest path to it from a source. */
const depths = (links: Link[]) => {
  const nodes = [...new Set(links.flatMap((l) => [l.source, l.target]))];
  const depth = new Map(nodes.map((n) => [n, 0]));

  for (let pass = 0; pass <= nodes.length; pass += 1) {
    let moved = false;

    for (const l of links) {
      const next = (depth.get(l.source) ?? 0) + 1;

      if (next > (depth.get(l.target) ?? 0)) {
        depth.set(l.target, next);
        moved = true;
      }
    }

    if (!moved) {
      return depth;
    }
  }

  throw new InvalidDrawingError("Flows must not loop.");
};

const flow = (links: Link[]) => {
  unique(links.map((l) => `${l.source}>${l.target}`));
  const depth = depths(links);
  const stages: string[] = [];

  for (const l of links) {
    for (const [node, heading] of [
      [l.source, l.from],
      [l.target, l.to],
    ]) {
      const stage = depth.get(node) ?? 0;
      insist(
        (stages[stage] ?? heading) === heading,
        "Give every node in one column the same from/to heading."
      );
      stages[stage] = heading;
    }
  }

  unique(stages);
  insist(stages.length <= 3, "Use at most 3 columns of nodes.");
  insist(depth.size <= 9, "Use at most 9 nodes.");
  const columns = [...depth.values()];
  insist(
    stages.every((_, s) => columns.filter((c) => c === s).length <= 4),
    "Use at most 4 nodes in a column."
  );

  const total = (node: string, end: "source" | "target") =>
    links.reduce((sum, l) => sum + (l[end] === node ? l.value : 0), 0);

  for (const node of depth.keys()) {
    const into = total(node, "target");
    const out = total(node, "source");
    insist(
      into === 0 || out === 0 || into === out,
      `Flows into and out of ${node} must balance; add a row for any residual.`
    );
  }

  return { depth, stages };
};

export const shapes = {
  D15: plate(
    "Rows date, series, value: 2 to 4 series (names up to 14 characters, including any unit), every date in each, ordered by date over 31+ days; each gets its own scale.",
    multi.extend({ value: z.number() }),
    { max: 1600, min: 4 },
    (rows, ink) => {
      const { dates, series } = pivot(rows, { max: 4, min: 2 });
      const times = timeline(dates);

      return (
        <SparkGrid
          cells={series.map((s) => ({
            data: times.map((date, i) => ({ date, value: s.values[i] })),
            domain: axis(s.values).domain,
            format: ink.format,
            kind: "line",
            label: s.name,
            title: s.name,
            zero: s.values.some((v) => v < 0),
          }))}
          height={Math.min(
            100,
            Math.floor((354 - series.length * 44) / series.length)
          )}
          label={ink.unitNote}
        />
      );
    }
  ),
  D16: plate(
    "Rows label, before, after: 2 to 7 distinct labels (up to 14 characters) on one scale, in the order to draw; options.labels is [earlier, later].",
    z.strictObject({ after: z.number(), before: z.number(), label: name(14) }),
    { max: 7, min: 2, takes: ["labels"] },
    (rows, ink) => {
      unique(rows.map((r) => r.label));

      return (
        <Dumbbell
          deltaFormat={signed(ink)}
          ends={periods(ink)}
          height={40 + rows.length * 40}
          label={ink.unitNote}
          rows={rows.map((r) => ({
            after: r.after,
            before: r.before,
            name: r.label,
          }))}
          tickFormat={ink.format}
          ticks={
            axis(
              rows.flatMap((r) => [r.before, r.after]),
              false
            ).ticks
          }
        />
      );
    }
  ),
  D17: plate(
    "Rows row, column, value: 2 to 8 row names (up to 10 characters), each with nonnegative values for every integer column 0 to 23 (hour of day), ordered by row group then column.",
    z.strictObject({
      column: z.number().int().min(0).max(23),
      row: name(10),
      value: z.number().nonnegative(),
    }),
    { max: 192, min: 48 },
    (rows, ink) => {
      const names = [...new Set(rows.map((r) => r.row))];
      insist(
        names.length >= 2 &&
          names.length <= 8 &&
          rows.length === names.length * 24 &&
          rows.every(
            (r, i) => r.column === i % 24 && r.row === names[Math.floor(i / 24)]
          ),
        "Give 2 to 8 rows, each with columns 0 to 23 in order."
      );
      const top = Math.max(...rows.map((r) => r.value));
      insist(top > 0, "An all-zero heatmap has no intensity scale.");

      const grid = Array.from({ length: names.length }, (_, i) =>
        rows.slice(i * 24, i * 24 + 24).map((r) => r.value)
      );

      return (
        <Heatmap
          domain={[0, top]}
          format={ink.format}
          label={ink.unitNote}
          rows={names}
          threshold={top * 0.8}
          values={grid}
        />
      );
    }
  ),
  D19: plate(
    "Rows group, label, value: 6 to 36 distinctly labelled items (up to 24 characters) in 2 to 5 groups (names up to 12 characters), nonnegative values on one scale.",
    z.strictObject({
      group: name(12),
      label: name(24),
      value: z.number().nonnegative(),
    }),
    { max: 36, min: 6 },
    (rows, ink) => {
      unique(rows.map((r) => r.label));
      const groups = new Set(rows.map((r) => r.group)).size;
      insist(groups >= 2 && groups <= 5, "Give 2 to 5 groups.");

      return (
        <StationStrip
          format={ink.format}
          height={340}
          label={ink.unitNote}
          medianTitle="Median"
          stations={rows.map((r) => ({
            group: r.group,
            name: r.label,
            value: r.value,
          }))}
          ticks={axis(rows.map((r) => r.value)).ticks}
        />
      );
    }
  ),
  D8: plate(
    "Rows label, group, x, y: 3 to 30 distinctly labelled points in exactly 2 groups (names up to 14 characters), nonnegative x and y; options.labels is [x title, y title], options.emphasis names one point to label.",
    z.strictObject({
      group: name(14),
      label: name(20),
      x: z.number().nonnegative(),
      y: z.number().nonnegative(),
    }),
    { max: 30, min: 3, takes: ["emphasis", "labels"] },
    (rows, ink) => {
      unique(rows.map((r) => r.label));
      unique(rows.map((r) => `${r.group}|${r.x}|${r.y}`));
      const groups = [...new Set(rows.map((r) => r.group))];
      insist(groups.length === 2, "Give exactly 2 groups.");
      insist(
        ink.emphasis === undefined ||
          rows.some((r) => r.label === ink.emphasis),
        "options.emphasis must be one of the point labels."
      );
      const [xTitle, yTitle] = periods(ink);
      const x = axis(rows.map((r) => r.x));
      const y = axis(rows.map((r) => r.y));

      return (
        <Scatter
          groups={{ filled: groups[0], hollow: groups[1] }}
          height={320}
          label={ink.unitNote}
          points={rows.map((r) => ({
            group: r.group === groups[0] ? "filled" : "hollow",
            name: r.label === ink.emphasis ? r.label : undefined,
            title: r.label,
            x: r.x,
            y: r.y,
          }))}
          xDomain={x.domain}
          xFormat={fmtNumber}
          xTickFormat={fmtNumber}
          xTicks={x.ticks}
          xTitle={xTitle}
          yDomain={y.domain}
          yFormat={ink.format}
          yTickFormat={ink.format}
          yTicks={y.ticks}
          yTitle={yTitle}
        />
      );
    }
  ),
  D9: plate(
    "Rows source, target, value, from, to: positive whole-number flows between up to 9 nodes (names up to 14 characters) in 2 or 3 columns of at most 4 nodes, from/to being the column headings (up to 12 characters); inflows equal outflows at middle nodes. options.emphasis names a node to mark red.",
    z.strictObject({
      from: name(12),
      source: name(14),
      target: name(14),
      to: name(12),
      value: z.number().int().positive(),
    }),
    { max: 16, min: 2, takes: ["emphasis"] },
    (rows, ink) => {
      const { depth, stages } = flow(rows);
      insist(
        ink.emphasis === undefined || depth.has(ink.emphasis),
        "options.emphasis must be one of the node names."
      );

      return (
        <Sankey
          data={{
            links: rows.map((r) => ({
              source: r.source,
              target: r.target,
              value: r.value,
            })),
            nodes: [...depth].map(([id, stage]) => ({
              alert: id === ink.emphasis,
              id,
              label: id,
              stage,
            })),
            stages,
          }}
          height={340}
          label={ink.unitNote}
        />
      );
    }
  ),
};
