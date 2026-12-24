import { scaleLinear, scaleUtc } from "d3-scale";
import type { ScaleLinear, ScaleTime } from "d3-scale";
import { area, line } from "d3-shape";

import { fmtDay } from "../../lib/format";
import { Chart } from "../core";
import { useScrub } from "../hooks";
import { Ring } from "../markers";
import { LINE } from "../roles";
import { Cursor, HRule } from "../rules";
import { ChartSvg } from "../svg";
import { Hatch, Rules, Stipple } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { ValueGrid } from "../value-grid";
import { Key } from "./key";
import { MonthAxis } from "./month-axis";
import { labelledTicks, monthTicks } from "./month-ticks";
import { scaleWidth } from "./room";

/** A layer's engraving, on paper: rules lie level, or stand upright. */
type Engraving = "hatch" | "stipple" | "rules" | "upright";

export interface Layer {
  label: string;
  values: number[];
  /** The layer's solid fill, used when it has no texture. */
  fill: string;
  /** Engrave the layer instead: paper underneath, then this texture. */
  texture?: Engraving;
  stroke: string;
}

interface StackedAreaProps {
  layers: Layer[];
  /** One per value; months along the bottom are labelled from these. */
  dates: Date[];
  height: number;
  y: {
    domain: [number, number];
    ticks: number[];
    format?: (v: number) => string;
  };
  /** A layer's value in the key, at the week the cursor is on. */
  format: (v: number) => string;
  label: string;
}

/** Plot geometry shared by every layer of one render. */
interface Frame {
  width: number;
  height: number;
  m: { bottom: number; left: number; right: number; top: number };
  x: ScaleTime<number, number>;
  dates: Date[];
  y: ScaleLinear<number, number>;
  /** Index of each point, 0…n-1. */
  idx: number[];
  /** Cumulative top of each layer, bottom layer first. */
  tops: number[][];
}

const cumulativeTops = (layers: Layer[]) => {
  const tops: number[][] = [];

  for (const [li, layer] of layers.entries()) {
    tops.push(layer.values.map((v, i) => v + (li > 0 ? tops[li - 1][i] : 0)));
  }

  return tops;
};

/** One pattern per engraving, each on paper. */
const LayerPatterns = (props: { tex: (name: string) => string }) => (
  <defs>
    <Hatch id={props.tex("hatch")} tone="fill-l4" />
    <Stipple id={props.tex("stipple")} tone="fill-l4" />
    <Rules id={props.tex("rules")} tone="fill-l5" />
    <Rules angle="upright" id={props.tex("upright")} tone="fill-l5" />
  </defs>
);

/** Filled bands (top layer painted first) and their edge lines. */
const AreaLayers = (props: {
  layers: Layer[];
  frame: Frame;
  tex: (name: string) => string;
}) => {
  const { dates, idx, tops, y } = props.frame;
  const x = (i: number) => props.frame.x(dates[i]);
  const stacked = props.layers.map((layer, li) => ({ layer, top: tops[li] }));

  return (
    <g clipPath={`url(#${props.tex("clip")}-sweep)`}>
      {stacked.toReversed().map(({ layer, top }) => {
        const d =
          area<number>()
            .x((i) => x(i))
            .y0(y(0))
            .y1((i) => y(top[i]))(idx) ?? "";

        const fill =
          layer.texture === undefined
            ? layer.fill
            : paint(props.tex(layer.texture));

        return <path key={layer.label} d={d} fill={fill} />;
      })}
      {stacked.map(({ layer, top }) => (
        <path
          key={layer.label}
          className={LINE}
          d={
            line<number>()
              .x((i) => x(i))
              .y((i) => y(top[i]))(idx) ?? ""
          }
          stroke={layer.stroke}
        />
      ))}
    </g>
  );
};

/** The cursor's week: a rule, and a ring where it crosses each layer. */
const ScrubCursor = (props: {
  chart: StackedAreaProps;
  frame: Frame;
  cx: number;
  index: number;
}) => {
  const { cx, index } = props;
  const { height: h, m, tops, y } = props.frame;

  return (
    <g>
      <Cursor x={cx} y0={m.top} y1={h - m.bottom} />
      {props.chart.layers.map((layer, li) => (
        <Ring
          key={layer.label}
          cx={cx}
          cy={y(tops[li][index])}
          size="md"
          stroke={layer.stroke}
          weight="cursor"
        />
      ))}
    </g>
  );
};

/** The value grid with its scale at the left: no rules at the top or sides. */
const Gridlines = (props: { chart: StackedAreaProps; frame: Frame }) => {
  const { height: h, m, width, y } = props.frame;

  return (
    <ValueGrid
      floor={h - m.bottom}
      format={props.chart.y.format ?? String}
      labelFloor
      ticks={props.chart.y.ticks}
      x0={m.left}
      x1={width - m.right}
      y={y}
    />
  );
};

/** The ink baseline, drawn over the layers' foot. */
const Baseline = (props: { frame: Frame }) => {
  const { height: h, m, width } = props.frame;

  return <HRule x0={m.left} x1={width - m.right} y={h - m.bottom} />;
};

/** The months along the bottom. */
const Axes = (props: { frame: Frame }) => {
  const { dates, height: h, m, x } = props.frame;

  return (
    <MonthAxis
      ticks={labelledTicks(
        monthTicks(dates[0], dates.at(-1) ?? dates[0]),
        (d) => d,
        (d) => x(d)
      )}
      y={h - m.bottom + 14}
      width={props.frame.width}
    />
  );
};

/** The layers, named at the week the cursor is on: top layer first. */
const Readout = (props: {
  chart: StackedAreaProps;
  index: number;
  tex: (name: string) => string;
}) => (
  <Key
    className="mb-3"
    date={fmtDay(props.chart.dates[props.index])}
    items={props.chart.layers.toReversed().map((layer) => ({
      fill:
        layer.texture === undefined
          ? layer.fill
          : paint(props.tex(layer.texture)),
      label: layer.label,
      value: props.chart.format(layer.values[props.index]),
    }))}
  />
);

/**
 * Stacked areas over a short index axis. The key above names every layer with
 * its value at the cursor, which rests on the last week.
 */
export const StackedArea = (props: StackedAreaProps) => {
  const tex = useTextureIds("sa");
  const n = props.dates.length;
  const scrub = useScrub(n - 1, props.dates);
  const top = <Readout chart={props} index={scrub.index} tex={tex} />;

  return (
    <Chart top={top}>
      {(width) => {
        const m = {
          bottom: 30,
          left: scaleWidth(props.y) + 8,
          right: 2,
          top: 8,
        };

        const h = props.height;

        const frame: Frame = {
          dates: props.dates,
          height: h,
          idx: Array.from({ length: n }, (_, i) => i),
          m,
          tops: cumulativeTops(props.layers),
          width,
          x: scaleUtc()
            .domain([props.dates[0], props.dates.at(-1) ?? props.dates[0]])
            .range([m.left, width - m.right]),
          y: scaleLinear()
            .domain(props.y.domain)
            .range([h - m.bottom, m.top]),
        };

        const positions = props.dates.map((d) => frame.x(d));
        const cx = positions[scrub.index];

        return (
          <ChartSvg
            height={h}
            label={props.label}
            width={width}
            {...scrub.bind(positions, { height: h, width })}
          >
            <LayerPatterns tex={tex} />
            <defs>
              <clipPath id={`${tex("clip")}-sweep`}>
                <rect
                  className="sweep"
                  x={0}
                  y={-20}
                  width={width}
                  height={h + 40}
                />
              </clipPath>
            </defs>
            <Gridlines chart={props} frame={frame} />
            <AreaLayers layers={props.layers} frame={frame} tex={tex} />
            <Baseline frame={frame} />
            <Axes frame={frame} />
            <ScrubCursor
              chart={props}
              frame={frame}
              cx={cx}
              index={scrub.index}
            />
          </ChartSvg>
        );
      }}
    </Chart>
  );
};
