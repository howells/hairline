import { format as d3format } from "d3-format";
import { scaleLinear } from "d3-scale";
import type { PointerEvent } from "react";

import { monthTickLabels } from "../../lib/format";
import type { NoteProps } from "../../schema/options";
import { crisp } from "../axes";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { DimGroup, TipText } from "../hover";
import { Dot } from "../markers";
import { DOT } from "../marks";
import type { DotSize } from "../marks";
import { PlotNote } from "../plot-note";
import { HRule, Stem, VRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { clamp, noteSpace, sansWidth, stagger } from "../util";
import type { BarcodeDatum } from "./barcode-lollipop.data";
import { TideKey } from "./tide-key";
import { argMax } from "./util-b";

interface BarcodeLollipopProps extends NoteProps {
  data: BarcodeDatum[];
  height?: number;
  format?: (v: number) => string;
  /** How many top days to label. Default 3. */
  top?: number;
  /** Draw one day large above the chart, its parts named (default true). */
  glyphKey?: boolean;
  /** Suffix on the value scale's figures, e.g. "m". */
  unit?: string;
  /** What the dot and the stem's foot stand for. Defaults to "High" and "Low". */
  ends?: [string, string];
  /** The drawing's accessible title. */
  title?: string;
}

const fmtGrouped = d3format(",.2~f");

const dayFmt = (d: Date) =>
  d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    weekday: "short",
  });

interface TopLabel {
  i: number;
  w: number;
  x: number;
  y: number;
}

/**
 * Centre x of each top-day label, pushed apart sideways where two would
 * overlap (adjacent peaks at similar heights), then kept inside [lo, hi].
 */
const spreadLabels = (labels: TopLabel[], lo: number, hi: number) => {
  const placed = labels.map((l) => ({ ...l })).toSorted((a, b) => a.x - b.x);
  const clash = (a: TopLabel, b: TopLabel) => Math.abs(a.y - b.y) < 14;

  for (let pass = 0; pass < 40; pass += 1) {
    let moved = false;

    for (const [k, b] of placed.entries()) {
      const a = placed[k - 1];
      const overlap = a === undefined ? 0 : a.x + a.w / 2 + 6 - (b.x - b.w / 2);

      if (a !== undefined && overlap > 0.5 && clash(a, b)) {
        a.x -= overlap / 2;
        b.x += overlap / 2;
        moved = true;
      }
    }

    for (const l of placed) {
      l.x = clamp(l.x, lo + l.w / 2, hi - l.w / 2);
    }

    if (!moved) {
      break;
    }
  }

  return new Map(placed.map((l) => [l.i, l.x]));
};

/** Indices of the `n` highest days. */
const topDays = (data: BarcodeDatum[], n: number) =>
  new Set(
    data
      .map((d, i) => ({ i, v: d.value }))
      .toSorted((a, b) => b.v - a.v)
      .slice(0, n)
      .map((d) => d.i)
  );

/** The day nearest `px`, or null more than a step outside the run. */
const dayUnder = (px: number, left: number, step: number, n: number) =>
  px < left - step || px > left + step * n
    ? null
    : clamp(Math.round((px - left) / step), 0, n - 1);

/** A top day's value label, centred over its dot, before any spreading. */
const topLabel = (
  i: number,
  datum: BarcodeDatum,
  format: (v: number) => string,
  x: (i: number) => number,
  y: (v: number) => number
): TopLabel => ({
  i,
  w: sansWidth(format(datum.value), 12),
  x: x(i),
  y: y(datum.value),
});

interface DayMarkProps {
  datum: BarcodeDatum;
  dim: boolean;
  dotSize: DotSize;
  format: (v: number) => string;
  /** The highest day: the one mark in ink. */
  hero: boolean;
  i: number;
  isTop: boolean;
  /** Centre of the value label, when it had to move off the dot. */
  labelX: number | undefined;
  /** Foot of the stem: the day's low, else zero. */
  low: number;
  x: number;
  y: (v: number) => number;
}

const DayMark = ({
  datum,
  dim,
  dotSize,
  format,
  hero,
  i,
  isTop,
  labelX,
  low,
  x,
  y,
}: DayMarkProps) => {
  const cy = y(datum.value);
  const r = DOT[hero ? "md" : dotSize];
  // A 2px stem sits on whole pixels, a 1px one on the half pixel.
  const stemX = hero ? Math.round(x) : crisp(x);

  return (
    <DimGroup dim={dim}>
      <Stem
        className={`grow-y from-top ${hero ? "stroke-hero" : "stroke-l4"}`}
        hero={hero}
        style={stagger(i, "dense")}
        x={x}
        y0={cy}
        y1={y(low)}
      />
      <Dot
        className={`pop ${hero ? "fill-hero" : "fill-l2"}`}
        cx={stemX}
        cy={cy}
        size={hero ? "md" : dotSize}
        style={stagger(i, "dense")}
      />
      {isTop ? (
        <Label
          anchor="middle"
          className="fade"
          voice={hero ? "value" : "axis"}
          x={labelX ?? x}
          y={cy - r - 8}
        >
          {format(datum.value)}
        </Label>
      ) : null}
    </DimGroup>
  );
};

/** A label under the first day and each month's first day, broadsheet style. */
const MonthTicks = (props: {
  data: BarcodeDatum[];
  floor: number;
  x: (i: number) => number;
}) => {
  const starts = props.data.flatMap((d, i) =>
    i === 0 || d.date.getUTCDate() === 1 ? [i] : []
  );

  const labels = monthTickLabels(starts.map((i) => props.data[i].date));

  return (
    <g>
      {starts.map((i, k) => (
        <Label
          key={`month-${props.data[i].date.toISOString()}`}
          voice="axis"
          x={props.x(i)}
          y={props.floor + 22}
        >
          {labels[k]}
        </Label>
      ))}
    </g>
  );
};

/** A scale figure with its unit; zero stands alone. */
const scaleText = (v: number, unit: string | undefined) =>
  unit === undefined || v === 0
    ? fmtGrouped(v).replace("-", "−")
    : `${fmtGrouped(v).replace("-", "−")} ${unit}`;

/** A day's tip: its date, value and, when it has one, its low. */
const DayTip = (props: {
  day: BarcodeDatum | undefined;
  ends: [string, string];
  format: (v: number) => string;
  x: number;
  y: number;
}) => {
  const { day, ends, format } = props;

  if (day === undefined) {
    return null;
  }

  return (
    <Tooltip x={props.x} y={props.y}>
      <TipText
        facts={[
          `${ends[0].toLowerCase()} ${format(day.value)}`,
          ...(day.low === undefined
            ? []
            : [`${ends[1].toLowerCase()} ${format(day.low)}`]),
        ]}
        lead={dayFmt(day.date)}
      />
    </Tooltip>
  );
};

/** Room right of the plot for the scale's widest figure and its gap. */
const scaleRoom = (ticks: number[], unit: string | undefined) =>
  10 + Math.max(...ticks.map((v) => sansWidth(scaleText(v, unit), 11)));

/** The quiet value scale on the right, with the zero rule drawn full. */
const ValueScale = (props: {
  right: number;
  ticks: number[];
  unit: string | undefined;
  width: number;
  y: (v: number) => number;
}) => (
  <g className="fade">
    {props.ticks.map((v) => (
      <g key={`value-${v}`}>
        <HRule
          kind={v === 0 ? "hairline" : "grid"}
          x0={0}
          x1={props.width - props.right}
          y={props.y(v)}
        />
        <Label anchor="end" middle voice="axis" x={props.width} y={props.y(v)}>
          {scaleText(v, props.unit)}
        </Label>
      </g>
    ))}
  </g>
);

/** The barcode: one hairline per calendar day, plus month labels. */
const Barcode = (props: {
  data: BarcodeDatum[];
  floor: number;
  hover: number | null;
  top: number;
  x: (i: number) => number;
}) => (
  <g>
    {props.data.map((d, i) => (
      <VRule
        className={`grow-y ${props.hover === i ? "stroke-l5 shape-crisp" : "grid-line"}`}
        key={`bar-${d.date.toISOString()}`}
        kind="plain"
        style={stagger(i, "dense")}
        x={props.x(i)}
        y0={props.top}
        y1={props.floor}
      />
    ))}
    <MonthTicks data={props.data} floor={props.floor} x={props.x} />
  </g>
);

/**
 * L3 Autumn tides. A vertical hairline for every day (the barcode), a
 * lollipop dot at each day's high water with a stem down to its low water, so
 * the stem is the day's range and the fortnightly spring and neap swell shows
 * in the stem lengths. The highest high waters are labelled.
 */
export const BarcodeLollipop = (props: BarcodeLollipopProps) => {
  const { data } = props;
  const height = props.height ?? 440;
  const format = props.format ?? fmtGrouped;
  const [highName, lowName] = props.ends ?? ["High", "Low"];
  const topN = props.top ?? 3;
  const hover = useHover<number>();
  const lows = data.map((d) => d.low ?? 0);
  // Zero is always on the scale.
  const lowest = Math.min(0, ...lows, ...data.map((d) => d.value));
  const highest = Math.max(0, ...data.map((d) => d.value));

  const top = topDays(data, topN);
  const peak = argMax(data.map((d) => d.value));

  return (
    <Plot>
      {(width) => {
        const scale = scaleLinear().domain([lowest, highest]);
        const ticks = scale.ticks(5);

        const m = {
          bottom: 30 + noteSpace(props.unitNote, width - 12, 20),
          left: 4,
          right: scaleRoom(ticks, props.unit),
          top: 10,
        };

        const floor = height - m.bottom;
        const step = (width - m.left - m.right) / Math.max(1, data.length - 1);
        const x = (i: number) => m.left + i * step;
        const y = scale.range([floor - 6, m.top + 22]);
        const dotSize: DotSize = step >= 8 ? "sm" : "xs";

        const labelX = spreadLabels(
          [...top].map((i) => topLabel(i, data[i], format, x, y)),
          Math.max(2, m.left - step / 2),
          width - 2
        );

        const onMove = (e: PointerEvent<SVGSVGElement>) => {
          const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
          const i = dayUnder(px, m.left, step, data.length);

          if (i === null) {
            hover.clear();

            return;
          }

          hover.show(i, x(i), y(data[i].value) - DOT[dotSize] - 6);
        };

        return (
          <>
            {props.glyphKey === false ? null : (
              <TideKey
                data={data}
                day={dayFmt}
                ends={[highName, lowName]}
                format={format}
                width={width}
              />
            )}
            <div className="relative">
              <ChartSvg
                height={height}
                label={`Daily ${highName.toLowerCase()} and ${lowName.toLowerCase()} over ${data.length} days. Highest: ${[...top].map((i) => `${dayFmt(data[i].date)} ${format(data[i].value)}`).join(", ")}`}
                leave={hover.clear}
                onPointerMove={onMove}
                title={
                  props.title ??
                  "One hairline per day, a lollipop at each value"
                }
                width={width}
              >
                <Barcode
                  data={data}
                  floor={floor}
                  hover={hover.key}
                  top={m.top}
                  x={x}
                />
                <ValueScale
                  right={m.right}
                  ticks={ticks}
                  unit={props.unit}
                  width={width}
                  y={y}
                />
                {data.map((d, i) => (
                  <DayMark
                    datum={d}
                    dim={hover.dim(i)}
                    dotSize={dotSize}
                    format={format}
                    i={i}
                    hero={i === peak}
                    isTop={top.has(i)}
                    labelX={labelX.get(i)}
                    key={`day-${d.date.toISOString()}`}
                    low={lows[i]}
                    x={x(i)}
                    y={y}
                  />
                ))}
                <PlotNote
                  text={props.unitNote}
                  width={width - m.left - m.right}
                  x={(m.left + width - m.right) / 2}
                  y={height - 6}
                />
              </ChartSvg>
              {hover.at === null ? null : (
                <DayTip
                  day={data[hover.at.key]}
                  ends={[highName, lowName]}
                  format={format}
                  x={hover.at.x}
                  y={hover.at.y}
                />
              )}
            </div>
          </>
        );
      }}
    </Plot>
  );
};
