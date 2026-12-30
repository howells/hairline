import { AggregateSankey } from "../charts/glance/aggregate-sankey";
import { BarRace } from "../charts/glance/bar-race";
import { BigSlice } from "../charts/glance/big-slice";
import { ChunkyBars } from "../charts/glance/chunky-bars";
import { CircularGraph } from "../charts/glance/circular-graph";
import { DivergingBar } from "../charts/glance/diverging-bar";
import { DotWaffle } from "../charts/glance/dot-waffle";
import { DrawIn } from "../charts/glance/draw-in";
import { DynamicStream } from "../charts/glance/dynamic-stream";
import { ForceGraph } from "../charts/glance/force-graph";
import { JitterStrip } from "../charts/glance/jitter-strip";
import { MatrixHeatGlance } from "../charts/glance/matrix-heat-glance";
import { PictorialBar } from "../charts/glance/pictorial-bar";
import { RainfallDualArea } from "../charts/glance/rainfall-dual-area";
import { RankStrip } from "../charts/glance/rank-strip";
import { ScatterMorph } from "../charts/glance/scatter-morph";
import { SingleAxis } from "../charts/glance/single-axis";
import { StaggerWave } from "../charts/glance/stagger-wave";
import { TreeLR } from "../charts/glance/tree-lr";
import { Violin } from "../charts/glance/violin";
import type { glanceSchemas } from "../schema/catalogue/glance";
import { resolveFormat } from "../schema/format";
import type { FormatDescriptor } from "../schema/format";
import type { Renderers } from "./types";

const fmt = (f: FormatDescriptor | undefined) =>
  f === undefined ? undefined : resolveFormat(f);

const dates = <T extends { date: string }>(rows: T[]) =>
  rows.map((row) => ({ ...row, date: new Date(`${row.date}T00:00:00Z`) }));

export const glanceCharts = {
  "aggregate-sankey": (p) => (
    <AggregateSankey
      data={p.data}
      format={fmt(p.format)}
      height={p.height}
      unit={p.unit}
      highlight={p.highlight}
      totals={p.totals}
    />
  ),
  "bar-race": (p) => (
    <BarRace
      data={p.data}
      format={fmt(p.format)}
      height={p.height}
      highlight={p.highlight}
    />
  ),
  "big-slice": (p) => (
    <BigSlice
      data={p.data}
      format={fmt(p.format)}
      formatShare={fmt(p.formatShare)}
      ringFormat={fmt(p.ringFormat)}
      height={p.height}
      highlight={p.highlight}
      rings={p.rings}
      noun={p.noun}
      intensityLabel={p.intensityLabel}
    />
  ),
  "chunky-bars": (p) => (
    <ChunkyBars
      data={p.data}
      format={fmt(p.format)}
      height={p.height}
      highlight={p.highlight}
    />
  ),
  "circular-graph": (p) => (
    <CircularGraph
      nodes={p.nodes}
      links={p.links}
      format={fmt(p.format)}
      height={p.height}
      highlight={p.highlight}
      selected={p.selected}
    />
  ),
  "diverging-bar": (p) => (
    <DivergingBar
      data={p.data}
      format={fmt(p.format)}
      height={p.height}
      highlight={p.highlight}
      alertLosses={p.alertLosses}
    />
  ),
  "dot-waffle": (p) => (
    <DotWaffle
      data={p.data}
      format={fmt(p.format)}
      height={p.height}
      highlight={p.highlight}
    />
  ),
  "draw-in": (p) => (
    <DrawIn
      data={dates(p.data)}
      format={fmt(p.format)}
      height={p.height}
      caption={p.caption}
    />
  ),
  "dynamic-stream": (p) => {
    const values = p.data.map((d) => d.value);

    const domain: [number, number] = [
      Math.min(0, ...values),
      Math.max(0, ...values),
    ];

    return (
      <DynamicStream
        feed={(step) => values[Math.max(0, Math.min(values.length - 1, step))]}
        window={values.length}
        domain={domain}
        height={p.height}
        format={fmt(p.format)}
      />
    );
  },
  "force-graph": (p) => (
    <ForceGraph
      nodes={p.nodes}
      links={p.links}
      format={fmt(p.format)}
      height={p.height}
      selected={p.selected}
    />
  ),
  "jitter-strip": (p) => (
    <JitterStrip
      data={p.data}
      format={fmt(p.format)}
      height={p.height}
      axisLabel={p.axisLabel}
      unit={p.unit}
      highlight={p.highlight}
      hero={p.hero}
      median={p.median}
    />
  ),
  "matrix-heat-glance": (p) => (
    <MatrixHeatGlance
      data={p.data}
      domain={p.domain}
      format={fmt(p.format)}
      height={p.height}
      unit={p.unit}
      keyUnit={p.keyUnit}
      highlight={p.highlight}
    />
  ),
  "pictorial-bar": (p) => (
    <PictorialBar
      data={p.data}
      format={fmt(p.format)}
      height={p.height}
      highlight={p.highlight}
      unit={p.unit}
    />
  ),
  "rainfall-dual-area": (p) => (
    <RainfallDualArea
      data={dates(p.data)}
      formatInput={fmt(p.formatInput)}
      formatOutput={fmt(p.formatOutput)}
      height={p.height}
      inputName={p.inputName}
      outputName={p.outputName}
      inputUnit={p.inputUnit}
      outputUnit={p.outputUnit}
    />
  ),
  "rank-strip": (p) => (
    <RankStrip data={p.data} height={p.height} highlight={p.highlight} />
  ),
  "scatter-morph": (p) => (
    <ScatterMorph
      data={p.data}
      format={fmt(p.format)}
      formatX={fmt(p.formatX)}
      formatY={fmt(p.formatY)}
      height={p.height}
      unit={p.unit}
      xLabel={p.xLabel}
      yLabel={p.yLabel}
    />
  ),
  "single-axis": (p) => (
    <SingleAxis
      data={p.data}
      columns={p.columns}
      ticks={p.ticks}
      format={fmt(p.format)}
      height={p.height}
      highlight={p.highlight}
      unit={p.unit}
      zone={p.zone}
    />
  ),
  "stagger-wave": (p) => (
    <StaggerWave
      data={dates(p.data)}
      format={fmt(p.format)}
      height={p.height}
      highlight={p.highlight}
      unit={p.unit}
    />
  ),
  "tree-lr": (p) => (
    <TreeLR
      data={p.data}
      height={p.height}
      highlight={p.highlight}
      noun={p.noun}
    />
  ),
  violin: (p) => (
    <Violin
      data={p.data}
      format={fmt(p.format)}
      height={p.height}
      unit={p.unit}
      noun={p.noun}
      lowIsBest={p.lowIsBest}
      highlight={p.highlight}
    />
  ),
} satisfies Renderers<typeof glanceSchemas>;
