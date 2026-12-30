import { scaleLinear } from "d3-scale";

import { Dumbbell } from "../charts/board/dumbbell";
import { HBars } from "../charts/board/h-bars";
import { Heatmap } from "../charts/board/heatmap";
import { MonthlyBars } from "../charts/board/monthly-bars";
import { Sankey } from "../charts/board/sankey";
import { Scatter } from "../charts/board/scatter";
import { SparkGrid } from "../charts/board/spark-grid";
import { StackedArea } from "../charts/board/stacked-area";
import { StationStrip } from "../charts/board/station-strip";
import { TimeLines } from "../charts/board/time-lines";
import type { boardSchemas } from "../schema/catalogue/board";
import { resolveFormat } from "../schema/format";
import type { Renderers } from "./types";

const toDate = (s: string) => new Date(`${s}T00:00:00Z`);

const axis = (values: number[], includeZero = false) => {
  const min = Math.min(...values, ...(includeZero ? [0] : []));
  const max = Math.max(...values, ...(includeZero ? [0] : []));
  const pad = min === max ? Math.max(Math.abs(min) * 0.1, 1) : 0;

  const scale = scaleLinear()
    .domain([includeZero && min === 0 ? 0 : min - pad, max + pad])
    .nice(4);

  const [lo, hi] = scale.domain();

  return { domain: [lo, hi] satisfies [number, number], ticks: scale.ticks(4) };
};

const label = (title: string | undefined, fallback: string) =>
  title ?? fallback;

const tones = ["s1", "s2", "s3", "s4"] as const;
const textures = [undefined, "hatch", "stipple", "rules", "upright"] as const;

export const boardCharts = {
  dumbbell: (p) => (
    <Dumbbell
      label={label(p.title, "Paired values")}
      height={p.height ?? 300}
      rows={p.rows}
      ends={p.ends}
      ticks={axis(p.rows.flatMap((r) => [r.before, r.after])).ticks}
      tickFormat={resolveFormat(p.format)}
      deltaFormat={resolveFormat(p.format)}
      unit={p.unit}
    />
  ),
  "h-bars": (p) => (
    <HBars
      label={label(p.title, "Horizontal bars")}
      height={p.height ?? 300}
      rows={p.rows}
      ticks={
        axis(
          p.rows.map((r) => r.value),
          true
        ).ticks
      }
      format={resolveFormat(p.format)}
    />
  ),
  heatmap: (p) => {
    const values = p.rows.map((r) => r.values);
    const { domain } = axis([...values.flat(), p.threshold]);

    return (
      <Heatmap
        label={label(p.title, "Hourly heatmap")}
        rows={p.rows.map((r) => r.name)}
        values={values}
        domain={domain}
        threshold={p.threshold}
        format={resolveFormat(p.format)}
      />
    );
  },
  "monthly-bars": (p) => {
    const fmt = resolveFormat(p.format);

    const sums = p.dates.map((_, i) =>
      p.series.reduce((sum, s) => sum + s.values[i], 0)
    );

    return (
      <MonthlyBars
        label={label(p.title, "Monthly bars")}
        height={p.height ?? 300}
        months={p.dates.map(toDate)}
        rest={p.dates.length - 1}
        stacks={p.series.map((s, i) => ({
          label: s.name,
          tone: tones[i],
          values: s.values,
        }))}
        y={{
          ...axis([...sums, ...(p.plan === undefined ? [] : [p.plan])], true),
          format: fmt,
        }}
        format={fmt}
        diverging={p.diverging}
        plan={p.plan === undefined ? undefined : { value: p.plan }}
      />
    );
  },
  sankey: (p) => (
    <Sankey
      label={label(p.title, "Flow diagram")}
      height={p.height ?? 350}
      data={{ links: p.links, nodes: p.nodes, stages: p.stages }}
    />
  ),
  scatter: (p) => {
    const x = axis(p.points.map((d) => d.x));

    const y = axis([
      ...p.points.map((d) => d.y),
      ...(p.limit === undefined ? [] : [p.limit]),
    ]);

    const xf = resolveFormat(p.xFormat ?? p.format);
    const yf = resolveFormat(p.yFormat ?? p.format);

    return (
      <Scatter
        label={label(p.title, "Scatter plot")}
        height={p.height ?? 300}
        points={p.points}
        groups={p.groups}
        xDomain={x.domain}
        yDomain={y.domain}
        xTicks={x.ticks}
        yTicks={y.ticks}
        xTitle={p.xTitle}
        yTitle={p.yTitle}
        xFormat={xf}
        yFormat={yf}
        xTickFormat={xf}
        yTickFormat={yf}
        limit={p.limit}
        limitLabel={p.limitLabel}
      />
    );
  },
  "spark-grid": (p) => (
    <SparkGrid
      label={label(p.title, "Small multiples")}
      height={p.height}
      cells={p.cells.map((c) => {
        const fmt = resolveFormat(c.format ?? p.format);

        const base = {
          domain: axis(
            [
              ...c.data.map((d) => d.value),
              ...(c.plan === undefined ? [] : [c.plan]),
              ...(c.threshold === undefined ? [] : [c.threshold.value]),
            ],
            c.kind !== "line" && c.kind !== "step"
          ).domain,
          format: fmt,
          label: c.title,
          title: c.title,
        };

        if (c.kind === "line" || c.kind === "step") {
          return {
            ...base,
            area: c.area,
            data: c.data.map((d) => ({ ...d, date: toDate(d.date) })),
            kind: c.kind,
            threshold: c.threshold,
            zero: c.zero,
          };
        }

        return {
          ...base,
          kind: c.kind,
          months: c.data.map((d) => toDate(d.date)),
          plan: c.plan,
          values: c.data.map((d) => d.value),
        };
      })}
    />
  ),
  "stacked-area": (p) => {
    const fmt = resolveFormat(p.format);

    const totals = p.dates.map((_, i) =>
      p.layers.reduce((sum, s) => sum + s.values[i], 0)
    );

    return (
      <StackedArea
        label={label(p.title, "Stacked area")}
        height={p.height ?? 300}
        dates={p.dates.map(toDate)}
        y={{ ...axis(totals, true), format: fmt }}
        format={fmt}
        layers={p.layers.map((s, i) => ({
          fill: "var(--hl-l3)",
          label: s.name,
          stroke: "var(--hl-l2)",
          texture: textures[i],
          values: s.values,
        }))}
      />
    );
  },
  "station-strip": (p) => (
    <StationStrip
      label={label(p.title, "Grouped observations")}
      height={p.height ?? 300}
      stations={p.stations}
      ticks={axis(p.stations.map((s) => s.value)).ticks}
      format={resolveFormat(p.format)}
      medianTitle={p.medianTitle ?? "Median"}
    />
  ),
  "time-lines": (p) => {
    const fmt = resolveFormat(p.format);
    const all = p.series.flatMap((s) => s.data.map((d) => d.value));

    const a = axis(
      [...all, ...(p.threshold ? [p.threshold.value] : [])],
      p.zero === true || p.fill === "area"
    );

    return (
      <TimeLines
        label={label(p.title, "Time series")}
        height={p.height ?? 300}
        rest={p.series[0].data.length - 1}
        y={{ ...a, format: fmt, side: p.axisSide }}
        texture={p.texture}
        endLabels={p.endLabels}
        series={p.series.map((s, i) => ({
          ...s,
          data: s.data.map((d) => ({ ...d, date: toDate(d.date) })),
          format: fmt,
          tone: i === 0 ? 1 : 2,
        }))}
        fill={p.fill}
        future={p.future}
        readout={p.readout}
        step={p.step}
        zero={p.zero}
        threshold={p.threshold}
        bands={p.bands?.map((b) => ({
          ...b,
          from: toDate(b.from),
          to: toDate(b.to),
        }))}
      />
    );
  },
} satisfies Renderers<typeof boardSchemas>;
