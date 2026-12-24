import { scaleLinear, scaleUtc } from "d3-scale";
import { line } from "d3-shape";
import type { ReactNode } from "react";

import type { Point } from "../../lib/data";
import { fmtDay } from "../../lib/format";
import type { Margin } from "../axes";
import { Chart, SplitClips } from "../core";
import { useScrub } from "../hooks";
import { Ring } from "../markers";
import { Pointer } from "../pointer";
import { ReferenceOverlay } from "../references";
import { DOT, LINE, RULE_ZERO } from "../roles";
import { Cursor, HGrid } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { DottedPath } from "../texture";
import { useTextureIds } from "../texture-ids";
import { ValueGrid } from "../value-grid";
import { inRun, worstRun } from "./breach";
import type { Threshold } from "./breach";
import { CursorTags, FigureReadout, ValueReadout } from "./cursor-readouts";
import { Key } from "./key";
import { keyItem } from "./key-item";
import { StackedEndLabels } from "./line-end-stack";
import { MonthAxis } from "./month-axis";
import { labelledTicks, monthTicks } from "./month-ticks";
import { stackRoom } from "./room";
import { Patterns, SeasonBands, ShadeLayer } from "./time-fills";
import {
  DOT_TONE,
  LINE_TONE,
  checkEndLabels,
  curveOf,
  endSeriesOf,
  gridEnd,
  isRightAxis,
  seriesKey,
  sideMargins,
} from "./time-frame";
import type { Frame, LineSeries, Readout, TimeLinesProps } from "./time-frame";

export type { LineSeries } from "./time-frame";

/** Room above the plot for whatever sits there. */
const topRoom = (props: TimeLinesProps, readout: Readout) => {
  if (readout === "figure") {
    return 72;
  }

  if (readout === "value" || props.bands !== undefined) {
    return 28;
  }

  if (props.y.title !== undefined) {
    return 28;
  }

  // A right-hand scale's top label sits above its gridline.
  return isRightAxis(props.y) ? 18 : 8;
};

const plotMargin = (props: TimeLinesProps, readout: Readout): Margin => {
  if (props.compact === true) {
    return { bottom: 4, left: 2, right: 2, top: 4, ...props.margin };
  }

  const right =
    props.endLabels === undefined
      ? 2
      : stackRoom(
          endSeriesOf(props, () => 0),
          props.endLabels
        );

  return {
    bottom: 30,
    ...sideMargins(props.y, 8, right),
    top: topRoom(props, readout),
    ...props.margin,
  };
};

const chartTop = (
  props: TimeLinesProps,
  readout: Readout,
  index: number
): ReactNode => {
  if (props.compact === true) {
    return null;
  }

  if (readout === "legend") {
    return (
      <Key
        className="mb-3"
        date={fmtDay(props.series[0].data[index].date)}
        items={props.series.map((s) => ({
          fill: LINE_TONE[s.tone].past,
          label: s.name,
          value: s.format(s.data[index].value),
        }))}
      />
    );
  }

  return null;
};

/** Clip for the alert overlay: the side of the threshold that breaks it. */
const AlertClip = (props: { frame: Frame; threshold: Threshold }) => {
  const { height, id, width, y } = props.frame;
  const th = props.threshold;
  const thY = y(th.value);

  return (
    <defs>
      <clipPath id={`${id}-alert`}>
        {th.alert === "below" ? (
          <rect x={0} y={thY} width={width} height={height - thY + 20} />
        ) : (
          <rect x={0} y={-20} width={width} height={thY + 20} />
        )}
      </clipPath>
    </defs>
  );
};

/**
 * A series' vertices from index `from`, in px; a stepped series gains the
 * corner of each step, so its dots follow the staircase the solid line draws.
 */
const verticesFrom = (
  frame: Frame,
  data: Point[],
  from: number,
  step: boolean
) =>
  data.slice(from).flatMap((p, k, rest) => {
    const at = { x: frame.x(p.date), y: frame.y(p.value) };
    const prev = rest[k - 1];

    if (!step || prev === undefined) {
      return [at];
    }

    return [{ x: at.x, y: frame.y(prev.value) }, at];
  });

/** One series: solid up to the cursor, then evenly dotted, or solid throughout. */
const SeriesLine = (props: {
  frame: Frame;
  series: LineSeries;
  d: string;
  cursor: number;
  step: boolean;
}) => {
  const { cursor, d, frame, series: s } = props;
  const tone = LINE_TONE[s.tone];

  const vertices = (from: number) =>
    verticesFrom(frame, s.data, from, props.step);

  if (s.dashed === true) {
    return <DottedPath points={vertices(0)} tone={DOT_TONE[s.tone]} />;
  }

  if (frame.future === "none") {
    return <path className={LINE} d={d} stroke={tone.past} />;
  }

  return (
    <g>
      <path
        className={LINE}
        d={d}
        stroke={tone.past}
        clipPath={`url(#${frame.id}-past)`}
      />
      <DottedPath points={vertices(cursor)} tone={DOT_TONE[s.tone]} />
    </g>
  );
};

/** Shade, lines and the worst breach in red. */
const SeriesLayer = (props: {
  chart: TimeLinesProps;
  frame: Frame;
  cursor: number;
  run: [number, number] | null;
}) => {
  const { chart, frame, run } = props;
  const { id, x, y } = frame;

  const linePath = (data: Point[]) =>
    line<Point>()
      .x((d) => x(d.date))
      .y((d) => y(d.value))
      .curve(curveOf(chart))(data) ?? "";

  const [primary] = chart.series;

  return (
    <g clipPath={`url(#${id}-sweep)`}>
      <ShadeLayer chart={chart} frame={frame} />
      {chart.series.map((s) => (
        <SeriesLine
          key={seriesKey(s)}
          frame={frame}
          series={s}
          d={linePath(s.data)}
          cursor={props.cursor}
          step={chart.step === true}
        />
      ))}
      {run !== null && (
        <path
          className={`${LINE} stroke-alert`}
          d={linePath(primary.data.slice(Math.max(0, run[0] - 1), run[1] + 2))}
          clipPath={`url(#${id}-alert)`}
        />
      )}
    </g>
  );
};

/** The threshold as a target line, named when it has a label. */
const ThresholdRule = (props: { frame: Frame; threshold: Threshold }) => {
  const { m, plotBottom, width, y } = props.frame;
  const { label, value } = props.threshold;

  return (
    <ReferenceOverlay
      along="y"
      plane={{ x0: m.left, x1: width - m.right, y0: m.top, y1: plotBottom }}
      refs={[
        label === undefined || label === "" ? { value } : { label, value },
      ]}
      scale={y}
    />
  );
};

/** Clear space kept around the date under the cursor, px. */
const DATE_CLEAR = 64;

/** The months under the plot; those near the cursor's date give way. */
const MonthTicks = (props: {
  frame: Frame;
  ticks: Date[];
  /** The cursor's x when a date sits under it. */
  dateX: number | null;
}) => {
  const { dateX, frame } = props;

  const months = labelledTicks(
    props.ticks,
    (d) => d,
    (d) => frame.x(d)
  ).filter((t) => dateX === null || Math.abs(t.x - dateX) > DATE_CLEAR);

  return (
    <MonthAxis ticks={months} y={frame.plotBottom + 14} width={frame.width} />
  );
};

const ScrubCursor = (props: {
  chart: TimeLinesProps;
  frame: Frame;
  readout: Readout;
  cx: number;
  index: number;
  run: [number, number] | null;
}) => {
  const { chart, cx, frame, index, readout } = props;
  const { m, plotBottom, y } = frame;
  const compact = chart.compact === true;
  const lift = readout === "value" ? 6 : 0;
  const red = inRun(props.run, index);

  return (
    <g>
      <Cursor x={cx} y0={compact ? m.top : m.top - lift} y1={plotBottom} />
      {chart.series.map((s, i) => (
        <Ring
          key={seriesKey(s)}
          className={`${DOT} ${red && i === 0 ? "stroke-alert" : ""}`}
          cx={cx}
          cy={y(s.data[index].value)}
          size={compact ? "sm" : "md"}
          stroke={red && i === 0 ? undefined : LINE_TONE[s.tone].past}
          weight="cursor"
        />
      ))}
      {readout === "value" && (
        <ValueReadout
          x={cx}
          y={m.top - 14}
          text={chart.series[0].format(chart.series[0].data[index].value)}
        />
      )}
      {readout === "tags" && (
        <CursorTags
          cx={cx}
          right={frame.width - m.right}
          min={m.top + 6}
          max={plotBottom - 8}
          plate={chart.fill !== undefined}
          tags={chart.series.map((s) => ({
            id: seriesKey(s),
            name: s.name,
            value: s.format(s.data[index].value),
            y: y(s.data[index].value),
          }))}
        />
      )}
      {chart.dateReadout === true && (
        <Label
          anchor="middle"
          className="fill-text"
          dy="0.71em"
          voice="axis"
          x={cx}
          y={plotBottom + 14}
        >
          {fmtDay(chart.series[0].data[index].date)}
        </Label>
      )}
    </g>
  );
};

/**
 * The value grid with its scale (or, for a sparkline, one baseline), the
 * baseline under the plot, and the zero rule where zero sits above it.
 */
const Grid = (props: { chart: TimeLinesProps; frame: Frame }) => {
  const { chart, frame } = props;
  const { m, plotBottom, width } = frame;

  if (chart.compact === true) {
    const ys = chart.zero === true ? [frame.y(0)] : [plotBottom];

    return (
      <HGrid ys={ys} x0={m.left} x1={width - m.right} className={RULE_ZERO} />
    );
  }

  const x1 = gridEnd(chart.y, width, m.right);

  const rules =
    chart.zero === true && frame.y(0) < plotBottom - 1
      ? [plotBottom, frame.y(0)]
      : [plotBottom];

  return (
    <>
      {chart.y.title === undefined ? null : (
        <Label voice="axis" x={0} y={m.top - 14}>
          {chart.y.title}
        </Label>
      )}
      <ValueGrid
        floor={plotBottom}
        format={chart.y.format ?? String}
        labelFloor
        side={chart.y.side}
        ticks={chart.y.ticks ?? []}
        x0={m.left}
        x1={x1}
        y={frame.y}
      />
      <HGrid ys={rules} x0={m.left} x1={x1} className={RULE_ZERO} />
    </>
  );
};

type Scrub = ReturnType<typeof useScrub>;

const makeFrame = (
  chart: TimeLinesProps,
  readout: Readout,
  tex: (name: string) => string,
  width: number
): Frame => {
  const dates = chart.series[0].data.map((d) => d.date);
  const m = plotMargin(chart, readout);
  const h = chart.height;

  return {
    future: chart.future ?? "dotted",
    height: h,
    id: tex("clip"),
    m,
    plotBottom: h - m.bottom,
    tex,
    width,
    x: scaleUtc()
      .domain([dates[0], dates.at(-1) ?? dates[0]])
      .range([m.left, width - m.right]),
    y: scaleLinear()
      .domain(chart.y.domain)
      .range([h - m.bottom, m.top]),
  };
};

const TimeLinesPlot = (props: {
  chart: TimeLinesProps;
  tex: (name: string) => string;
  readout: Readout;
  scrub: Scrub;
  width: number;
}) => {
  const { chart, readout, scrub, width } = props;
  const frame = makeFrame(chart, readout, props.tex, width);
  const dates = chart.series[0].data.map((d) => d.date);
  const positions = dates.map((d) => frame.x(d));
  const cx = positions[scrub.index];
  const ticks = monthTicks(dates[0], dates.at(-1) ?? dates[0]);
  const compact = chart.compact === true;
  const showCursor = scrub.isHovering || (chart.cursorAtRest ?? true);
  const dateX = chart.dateReadout === true && showCursor ? cx : null;
  const run = worstRun(chart.threshold, chart.series[0].data);
  // The split stays at rest when the cursor is hidden.
  const cursor = scrub.index;

  return (
    <ChartSvg
      height={chart.height}
      label={chart.label}
      width={width}
      {...scrub.bind(positions, { height: chart.height, width })}
    >
      <SplitClips id={frame.id} x={cx} width={width} height={chart.height} />
      <Patterns chart={chart} frame={frame} />
      {chart.threshold !== undefined && (
        <AlertClip frame={frame} threshold={chart.threshold} />
      )}
      {chart.bands !== undefined && (
        <SeasonBands bands={chart.bands} frame={frame} />
      )}
      <Grid chart={chart} frame={frame} />
      <SeriesLayer chart={chart} frame={frame} cursor={cursor} run={run} />
      {chart.threshold !== undefined && (
        <ThresholdRule frame={frame} threshold={chart.threshold} />
      )}
      {chart.endLabels === undefined ? null : (
        <StackedEndLabels
          options={{
            ...chart.endLabels,
            max: frame.plotBottom - 6,
            min: frame.m.top + 6,
          }}
          series={endSeriesOf(chart, frame.y)}
          x={width - frame.m.right}
        />
      )}
      {!compact && <MonthTicks frame={frame} ticks={ticks} dateX={dateX} />}
      {readout === "figure" && (
        <FigureReadout
          x={frame.m.left}
          value={chart.series[0].format(
            chart.series[0].data[scrub.index].value
          )}
          date={fmtDay(chart.series[0].data[scrub.index].date)}
        />
      )}
      {showCursor && (
        <ScrubCursor
          chart={chart}
          frame={frame}
          readout={readout}
          cx={cx}
          index={scrub.index}
          run={run}
        />
      )}
    </ChartSvg>
  );
};

/** The plot with one tip over it: the date, then every series, highest first. */
const PooledPlot = (props: {
  chart: TimeLinesProps;
  tex: (name: string) => string;
  width: number;
}) => {
  const { chart, width } = props;
  const frame = makeFrame(chart, "pooled", props.tex, width);
  const [primary] = chart.series;

  const stops = primary.data.map((point, key) => ({
    key,
    lead: fmtDay(point.date),
    rows: chart.series
      .toSorted((a, b) => b.data[key].value - a.data[key].value)
      .map((s) => ({ name: s.name, value: s.format(s.data[key].value) })),
    x: frame.x(point.date),
    y: frame.y(point.value),
  }));

  return (
    <div className="relative">
      <Pointer
        axis="x"
        height={chart.height}
        reach={Infinity}
        stops={stops}
        width={width}
      >
        {(view) => (
          <TimeLinesPlot
            chart={chart}
            tex={props.tex}
            readout="pooled"
            scrub={{
              bind: () => view.svg,
              index: view.key ?? chart.rest,
              isHovering: view.key !== null,
            }}
            width={width}
          />
        )}
      </Pointer>
    </div>
  );
};

/** Weekly lines with a scrub cursor: solid before it, evenly dotted after. */
export const TimeLines = (props: TimeLinesProps) => {
  checkEndLabels(props);
  const tex = useTextureIds("tl");
  const dates = props.series[0].data.map((d) => d.date);
  const scrub = useScrub(props.rest, dates, props.sync);

  const readout =
    props.readout ??
    (props.compact === true || props.endLabels !== undefined
      ? "none"
      : "legend");

  return (
    <Chart
      top={chartTop(props, readout, scrub.index)}
      bottom={
        props.bottomLegend === undefined ? undefined : (
          <Key items={props.bottomLegend.map(keyItem)} className="mt-3" />
        )
      }
    >
      {(width) =>
        readout === "pooled" ? (
          <PooledPlot chart={props} tex={tex} width={width} />
        ) : (
          <TimeLinesPlot
            chart={props}
            tex={tex}
            readout={readout}
            scrub={scrub}
            width={width}
          />
        )
      }
    </Chart>
  );
};
