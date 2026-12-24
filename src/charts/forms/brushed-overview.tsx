import { scaleLinear, scaleUtc } from "d3-scale";
import type { ScaleLinear } from "d3-scale";
import { curveMonotoneX, line } from "d3-shape";
import { utcFormat } from "d3-time-format";
import { useState } from "react";
import type { PointerEvent } from "react";

import { dayTickLabels, fmtNumber, monthTickLabels } from "../../lib/format";
import { crisp } from "../axes";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import type { Hover } from "../hooks";
import { TipText } from "../hover";
import { Dot } from "../markers";
import { HRule, Stem } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { paint, useTextureIds } from "../texture-ids";
import { clamp, weeklyMean } from "../util";
import { ValueGrid } from "../value-grid";
import type { Span } from "./brush-math";
import { BrushStrip } from "./brush-strip";
import type { DayValue } from "./brushed-overview.data";

const fmtDay = utcFormat("%a %-d %b");

/** A difference from the average, always signed ("+15.6", "−2.1"). */
const signed = (v: number, format: (v: number) => string) => {
  const t = format(Math.abs(v));

  return `${v < 0 && t !== format(0) ? "−" : "+"}${t}`;
};

/** Days either side of the window's centre when it opens. */
const OPEN_HALF = 31;

/**
 * Left end of the detail and the strip: flush with the column. The start
 * grip's invisible 44px hit area hangs out past it.
 */
const X0 = 0;

/** The right-hand value column, which the end grip's 22px also fits in. */
const AXIS = 40;
const DETAIL_H = 360;

/** Month ticks when the window spans whole months, else days ("5 Oct · 12"). */
const tickLabels = (dates: Date[]) =>
  dates.every((d) => d.getUTCDate() === 1)
    ? monthTickLabels(dates)
    : dayTickLabels(dates);

interface DetailProps {
  data: DayValue[];
  format: (v: number) => string;
  formatTick: (v: number) => string;
  hover: Hover<number>;
  mean: number[];
  span: Span;
  width: number;
}

/** Date ticks along the floor, sized to the room. */
const DateTicks = (props: {
  floor: number;
  span: Span;
  data: DayValue[];
  x0: number;
  x1: number;
}) => {
  const t = scaleUtc()
    .domain([props.data[props.span.a].date, props.data[props.span.b].date])
    .range([props.x0, props.x1]);

  // Keep every date whole inside the plot's ends.
  const ticks = t
    .ticks(Math.max(2, Math.floor((props.x1 - props.x0) / 90)))
    .filter((d) => t(d) > props.x0 + 18 && t(d) < props.x1 - 18);

  const labels = tickLabels(ticks);

  return (
    <g>
      {ticks.map((d, k) => (
        <Label
          anchor="middle"
          key={d.toISOString()}
          voice="axis"
          x={t(d)}
          y={props.floor + 22}
        >
          {labels[k]}
        </Label>
      ))}
    </g>
  );
};

const stemClass = (peak: boolean, hover: boolean) => {
  if (peak) {
    return "stroke-ink";
  }

  return hover ? "stroke-l1" : "stroke-l4";
};

interface StemsProps {
  data: DayValue[];
  hover: number | null;
  mean: number[];
  peak: number;
  span: Span;
  x: (i: number) => number;
  y: ScaleLinear<number, number>;
}

/** One 1px stem a day, from its 7-day average out to the day's maximum. */
const Stems = (props: StemsProps) => (
  <g className="fade">
    {props.data.slice(props.span.a, props.span.b + 1).map((d, k) => {
      const i = props.span.a + k;
      const peak = i === props.peak;

      return (
        <Stem
          className={`transition-tone ${stemClass(peak, props.hover === i)}`}
          hero={peak}
          key={d.date.toISOString()}
          x={props.x(i)}
          y0={props.y(props.mean[i])}
          y1={props.y(d.value)}
        />
      );
    })}
  </g>
);

/** The window, redrawn: the calm weekly mean, each day a stem off it. */
const Detail = (props: DetailProps) => {
  const tex = useTextureIds("detail");
  const { a, b } = props.span;
  const values = props.data.slice(a, b + 1).map((d) => d.value);
  const means = props.mean.slice(a, b + 1);
  const peak = a + values.indexOf(Math.max(...values));
  const x1 = props.width - AXIS;
  const floor = DETAIL_H - 34;
  const x = scaleLinear().domain([a, b]).range([X0, x1]);

  const y = scaleLinear()
    .domain([Math.min(...values, ...means), Math.max(...values, ...means)])
    .nice(4)
    .range([floor - 8, 28]);

  const path =
    line<number>()
      .x((_, k) => x(a + k))
      .y((m) => y(m))
      .curve(curveMonotoneX)(means) ?? "";

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const i = clamp(Math.round(x.invert(px)), a, b);
    // The tip reads from the upper corner away from the day, over no stems.
    props.hover.show(i, x(i) < x1 * 0.4 ? x1 : X0, 0);
  };

  const label = `Daily values, ${fmtDay(props.data[a].date)} to ${fmtDay(props.data[b].date)}, with the 7-day average: highest ${props.format(props.data[peak].value)} on ${fmtDay(props.data[peak].date)}`;

  return (
    <ChartSvg
      className="touch-pan-y"
      height={DETAIL_H}
      label={label}
      leave={props.hover.clear}
      onPointerMove={onMove}
      width={props.width}
    >
      <defs>
        <clipPath id={tex("plot")}>
          <rect height={DETAIL_H} width={x1 - X0 + 8} x={X0 - 4} y={0} />
        </clipPath>
      </defs>
      <ValueGrid
        floor={floor}
        ticks={y.ticks(4)}
        format={props.formatTick}
        side="right"
        x0={X0}
        x1={props.width}
        y={y}
      />
      <HRule x0={X0} x1={props.width} y={floor} />
      <DateTicks
        data={props.data}
        floor={floor}
        span={props.span}
        x0={X0}
        x1={x1}
      />
      <Stems
        data={props.data}
        hover={props.hover.key}
        mean={props.mean}
        peak={peak}
        span={props.span}
        x={x}
        y={y}
      />
      <path
        className="draw stroke-l2 stroke-medium cap-round fill-none"
        clipPath={paint(tex("plot"))}
        d={path}
        pathLength={1}
      />
      {props.hover.key === null || props.hover.key === peak ? null : (
        <Dot
          className="fill-l2"
          cx={crisp(x(props.hover.key))}
          cy={y(props.data[props.hover.key].value)}
          size="sm"
        />
      )}
      <Dot
        className="pop fill-hero"
        cx={Math.round(x(peak))}
        cy={y(props.data[peak].value)}
        size="md"
      />
      <Label
        anchor="middle"
        className="fade"
        voice="value"
        x={clamp(x(peak), X0 + 16, x1 - 16)}
        y={y(props.data[peak].value) - 10}
      >
        {props.format(props.data[peak].value)}
      </Label>
    </ChartSvg>
  );
};

/**
 * O8 Overview and detail. A year of daily values as a thin
 * strip, drawn as its 7-day average so the year reads as one smooth
 * silhouette; the outlined window on it chooses the days the detail above
 * draws: the average as a calm line, each day a stem off it, the window's
 * highest day in ink, read off a right-hand scale. Opens on a two-month
 * window centred on the year's highest day.
 */
export const BrushedOverview = (props: {
  data: DayValue[];
  /** How a value prints; a grouped number by default. */
  format?: (v: number) => string;
  /** How a value rule prints; `format` by default. */
  formatTick?: (v: number) => string;
}) => {
  const { data } = props;
  const format = props.format ?? fmtNumber;
  const formatTick = props.formatTick ?? format;

  const mean = weeklyMean(
    data.map((d) => d.value),
    "trailing"
  );

  const last = data.length - 1;
  const top = Math.max(...data.map((d) => d.value));
  const hottest = data.findIndex((d) => d.value === top);

  const [span, setSpan] = useState<Span>({
    a: clamp(hottest - OPEN_HALF, 0, last),
    b: clamp(hottest + OPEN_HALF, 0, last),
  });

  const hover = useHover<number>();

  return (
    <Plot
      overlay={
        hover.at === null ? null : (
          <Tooltip place="below" x={hover.at.x} y={hover.at.y}>
            <TipText
              facts={[
                format(data[hover.at.key].value),
                `${signed(data[hover.at.key].value - mean[hover.at.key], format)} vs 7-day average`,
              ]}
              lead={fmtDay(data[hover.at.key].date)}
            />
          </Tooltip>
        )
      }
    >
      {(width) => (
        <div className="flex flex-col gap-4">
          <Detail
            data={data}
            format={format}
            formatTick={formatTick}
            hover={hover}
            mean={mean}
            span={span}
            width={width}
          />
          <BrushStrip
            data={data}
            mean={mean}
            onChange={setSpan}
            span={span}
            width={width}
            x0={X0}
            x1={width - AXIS}
          />
        </div>
      )}
    </Plot>
  );
};
