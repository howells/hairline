import { scaleLinear } from "d3-scale";
import type { ScaleLinear } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";
import { utcFormat } from "d3-time-format";
import type { PointerEvent } from "react";

import { fmtNumber, monthTickLabels } from "../../lib/format";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import type { Hover } from "../hooks";
import { Dot } from "../markers";
import { HRule, Stem } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { CrossHatch, Hatch } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { clamp, sansWidth } from "../util";
import { ValueGrid } from "../value-grid";
import type { PlanWeek } from "./area-difference.data";

/** How far to either side of its week the tip reaches, px. */
const TIP_REACH = 120;

/** Under this width the tip takes a strip of this height under the dates. */
const NARROW = 480;
const TIP_STRIP = 68;

/** Value rules, as many as d3 finds for. */
const TICKS = 5;

const fmtWeek = utcFormat("%-d %b");

interface Frame {
  bottom: number;
  top: number;
  x: (i: number) => number;
  x0: number;
  x1: number;
  y: ScaleLinear<number, number>;
}

/** What the two lines are called and how their values print. */
interface Words {
  format: (v: number) => string;
  formatTick: (v: number) => string;
  /** The measured line's name, then the line it is set against. */
  series: [string, string];
}

const makeFrame = (
  data: PlanWeek[],
  width: number,
  height: number,
  words: Words
) => {
  const values = data.flatMap((d) => [d.actual, d.plan]);
  const bottom = height - 30;
  const top = 12;
  const lo = Math.min(...values);
  const hi = Math.max(...values);

  // A little air under the lowest week, so the floor never meets the line.
  const y = scaleLinear()
    .domain([lo - (hi - lo) * 0.06, hi])
    .range([bottom, top]);

  // Room for the widest value label and its gap, and for the end names.
  const x0 =
    Math.ceil(
      Math.max(
        ...y
          .ticks(TICKS)
          .map((t) => sansWidth(words.formatTick(t).replaceAll("1", "0"), 11))
      )
    ) + 8;

  const x1 =
    width -
    8 -
    Math.ceil(Math.max(...words.series.map((s) => sansWidth(s, 11))));

  const x = scaleLinear()
    .domain([0, data.length - 1])
    .range([x0, x1]);

  return { bottom, top, x: (i: number) => x(i), x0, x1, y } satisfies Frame;
};

/** Ends of the two lines, labelled in place; nudged apart when they meet. */
const EndLabels = (props: {
  data: PlanWeek[];
  frame: Frame;
  series: [string, string];
}) => {
  const last = props.data.at(-1);

  if (last === undefined) {
    return null;
  }

  const ya = props.frame.y(last.actual);
  const yp = props.frame.y(last.plan);
  const mid = (ya + yp) / 2;
  const half = Math.max(Math.abs(ya - yp), 14) / 2;
  const actualUp = ya <= yp;

  return (
    <g className="fade">
      <Label
        middle
        voice="label"
        x={props.frame.x1 + 8}
        y={actualUp ? mid - half : mid + half}
      >
        {props.series[0]}
      </Label>
      <Label
        middle
        voice="axis"
        x={props.frame.x1 + 8}
        y={actualUp ? mid + half : mid - half}
      >
        {props.series[1]}
      </Label>
    </g>
  );
};

/** Month initials under the plot and three quiet value rules behind it. */
const Axes = (props: {
  data: PlanWeek[];
  formatTick: (v: number) => string;
  frame: Frame;
  width: number;
}) => {
  const { frame } = props;
  const step = props.width < 520 ? 3 : 2;

  const firsts = props.data.flatMap((d, i) => {
    const prev = props.data[i - 1];

    const fresh =
      prev === undefined || prev.week.getUTCMonth() !== d.week.getUTCMonth();

    return fresh && d.week.getUTCMonth() % step === 0 ? [i] : [];
  });

  const labels = monthTickLabels(firsts.map((i) => props.data[i].week));

  return (
    <g>
      <ValueGrid
        floor={frame.bottom - 8}
        ticks={frame.y.ticks(TICKS)}
        format={props.formatTick}
        x0={frame.x0}
        x1={frame.x1}
        y={frame.y}
      />
      {firsts.map((i, k) => (
        <Label
          anchor="middle"
          key={props.data[i].week.toISOString()}
          voice="axis"
          x={clamp(
            frame.x(i),
            sansWidth(labels[k], 12) / 2 + 2,
            props.width - sansWidth(labels[k], 12) / 2 - 2
          )}
          y={frame.bottom + 22}
        >
          {labels[k]}
        </Label>
      ))}
    </g>
  );
};

/** The week under the pointer: a rule across the gap and a dot on each line. */
const GapReading = (props: { d: PlanWeek; frame: Frame; i: number }) => {
  const x = props.frame.x(props.i);
  const ya = props.frame.y(props.d.actual);
  const yp = props.frame.y(props.d.plan);

  return (
    <g className="pointer-events-none">
      <Stem
        className="stroke-ink"
        x={x}
        y0={Math.min(ya, yp)}
        y1={Math.max(ya, yp)}
      />
      <Dot className="fill-l4" cx={x} cy={yp} size="sm" />
      <Dot className="fill-hero" cx={x} cy={ya} size="md" />
    </g>
  );
};

interface SvgProps {
  data: PlanWeek[];
  height: number;
  hover: Hover<number>;
  title: string | undefined;
  width: number;
  words: Words;
}

const AreaDifferenceSvg = (props: SvgProps) => {
  const tex = useTextureIds("plan-gap");
  const { data } = props;
  const { series } = props.words;

  const frame = makeFrame(
    data,
    props.width,
    props.width < NARROW ? props.height - TIP_STRIP : props.height,
    props.words
  );

  const x = (_: PlanWeek, i: number) => frame.x(i);

  const between = area<PlanWeek>()
    .curve(curveMonotoneX)
    .x(x)
    .y0((d) => frame.y(d.plan))
    .y1((d) => frame.y(d.actual))(data);

  const above = area<PlanWeek>()
    .curve(curveMonotoneX)
    .x(x)
    .y0(frame.top - 8)
    .y1((d) => frame.y(d.plan))(data);

  const below = area<PlanWeek>()
    .curve(curveMonotoneX)
    .x(x)
    .y0(frame.bottom + 8)
    .y1((d) => frame.y(d.plan))(data);

  const trace = (key: "actual" | "plan") =>
    line<PlanWeek>()
      .curve(curveMonotoneX)
      .x(x)
      .y((d) => frame.y(d[key]))(data) ?? "";

  const ahead = data.filter((d) => d.actual >= d.plan).length;

  const label =
    props.title ??
    `${series[0]} against ${series[1]}, week by week: ${series[0]} at or above in ${ahead} of ${data.length} weeks`;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const t = (px - frame.x0) / (frame.x1 - frame.x0);
    const i = clamp(Math.round(t * (data.length - 1)), 0, data.length - 1);
    const d = data[i];

    // A phone has no room round the ribbon for the card: it reads in a strip
    // of its own under the dates.
    if (props.width < NARROW) {
      props.hover.show(i, props.width / 2, props.height - TIP_STRIP);

      return;
    }

    // The tip stands under every week it spans, in the empty ground there.
    const low = Math.min(
      ...data.flatMap((w, j) =>
        Math.abs(frame.x(j) - frame.x(i)) <= TIP_REACH ? [w.actual, w.plan] : []
      ),
      d.actual
    );

    props.hover.show(i, frame.x(i), frame.y(low));
  };

  return (
    <ChartSvg
      className="touch-pan-y"
      height={props.height}
      label={label}
      leave={props.hover.clear}
      onPointerMove={onMove}
      width={props.width}
    >
      <defs>
        <CrossHatch id={tex("lead")} tone="fill-hero" />
        <Hatch angle="rising" id={tex("hatch")} tone="fill-l4" />
        <clipPath id={tex("above")}>
          <path d={above ?? ""} />
        </clipPath>
        <clipPath id={tex("below")}>
          <path d={below ?? ""} />
        </clipPath>
      </defs>
      <Axes
        data={data}
        formatTick={props.words.formatTick}
        frame={frame}
        width={props.width}
      />
      <g className="fade">
        <path
          clipPath={paint(tex("above"))}
          d={between ?? ""}
          fill={paint(tex("lead"))}
        />
        <path
          clipPath={paint(tex("below"))}
          d={between ?? ""}
          fill={paint(tex("hatch"))}
        />
      </g>
      <HRule x0={frame.x0} x1={frame.x1} y={frame.bottom} />
      <path
        className="draw stroke-l3 stroke-medium cap-round fill-none"
        d={trace("plan")}
        pathLength={1}
      />
      <path
        className="draw stroke-ink stroke-medium cap-round fill-none"
        d={trace("actual")}
        pathLength={1}
      />
      <EndLabels data={data} frame={frame} series={series} />
      {props.hover.key === null ? null : (
        <GapReading
          d={data[props.hover.key]}
          frame={frame}
          i={props.hover.key}
        />
      )}
    </ChartSvg>
  );
};

const gapText = (d: PlanWeek, words: Words) => {
  const gap = d.actual - d.plan;
  const against = words.series[1].toLowerCase();

  if (gap === 0) {
    return `at ${against}`;
  }

  return `${words.format(Math.abs(gap))} ${gap > 0 ? "above" : "below"} ${against}`;
};

interface AreaDifferenceProps {
  data: PlanWeek[];
  /** How a value prints; a grouped number by default. */
  format?: (v: number) => string;
  /** How a value rule prints; `format` by default. */
  formatTick?: (v: number) => string;
  /** The measured line's name, then the line it is set against. */
  series?: [string, string];
  /** The accessible name. */
  title?: string;
}

/**
 * O5 Against normal. Two weekly lines; the gap between them is an ink
 * crosshatch where the measured line runs above the other and a single grey
 * hatch where it runs below.
 */
export const AreaDifference = (props: AreaDifferenceProps) => {
  const { data } = props;
  const hover = useHover<number>();
  const format = props.format ?? fmtNumber;

  const words: Words = {
    format,
    formatTick: props.formatTick ?? format,
    series: props.series ?? ["Actual", "Plan"],
  };

  return (
    <Plot
      overlay={
        hover.at === null ? null : (
          <Tooltip place="below" x={hover.at.x} y={hover.at.y}>
            <b>{`Week of ${fmtWeek(data[hover.at.key].week)}`}</b>
            <span className="block">
              {`${format(data[hover.at.key].actual)} · ${gapText(data[hover.at.key], words)}`}
            </span>
          </Tooltip>
        )
      }
    >
      {(width) => (
        <AreaDifferenceSvg
          data={data}
          height={460}
          hover={hover}
          title={props.title}
          width={width}
          words={words}
        />
      )}
    </Plot>
  );
};
