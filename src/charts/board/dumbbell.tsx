import { scaleBand, scaleLinear } from "d3-scale";
import type { ScaleBand, ScaleLinear } from "d3-scale";

import { Chart } from "../core";
import { useHover } from "../hooks";
import { DimGroup, HitRect } from "../hover";
import { Dot } from "../markers";
import { LABEL } from "../roles";
import { VGrid } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { sansWidth, stagger } from "../util";
import { Key } from "./key";
import { nameWidth } from "./room";
import { labelGap, thinTicks } from "./thin-ticks";

/** Gap between a row's name and the plot's labels, px. */
const NAME_GAP = 20;

/** Gap between a row's far dot and its change, px. */
const VALUE_GAP = 14;

/** Under this width, px, each row's name takes its own line over the plot. */
const NARROW = 480;

/** Room over the plot for the unit, px. */
const UNIT_ROOM = 22;

/** Where a stacked row's name and dots sit, from the row's middle, px. */
const STACK_NAME = -9;
const STACK_MARK = 8;

/** How the scale's labels and each row's change are set. */
interface Formats {
  tick: (v: number) => string;
  delta: (v: number) => string;
}

/**
 * How far the scale can run from `from`: far enough that the last tick's label
 * and every row's change, set past its far dot, end at the svg's edge.
 */
const scaleReach = (
  rows: Row[],
  ticks: number[],
  width: number,
  from: number,
  fmt: Formats
) => {
  const [first = 0] = ticks;
  const span = (ticks.at(-1) ?? first) - first;
  const lastLabel = sansWidth(fmt.tick(ticks.at(-1) ?? first));

  return Math.min(
    width - Math.ceil(lastLabel / 2) - from,
    ...rows.map(
      (r) =>
        ((width - VALUE_GAP - sansWidth(fmt.delta(r.after - r.before)) - from) *
          span) /
        Math.max(1, Math.max(r.before, r.after) - first)
    )
  );
};

interface Row {
  name: string;
  before: number;
  after: number;
}

/** One row: label, then a solid 2px rung from before (grey) to after (ink). */
const DumbbellRow = (props: {
  row: Row;
  /** The biggest rise, the one red. */
  worst: boolean;
  i: number;
  x: ScaleLinear<number, number>;
  y: ScaleBand<string>;
  width: number;
  /** Where the name ends beside the plot, or starts over it. */
  labelX: number;
  stacked: boolean;
  dim: boolean;
  delta: (v: number) => string;
  onHover: (name: string) => void;
}) => {
  const { i, row: r, x, y } = props;
  const bh = y.bandwidth();
  const middle = (y(r.name) ?? 0) + bh / 2;
  const cy = Math.round(middle + (props.stacked ? STACK_MARK : 0));
  const ink = props.worst ? "fill-alert" : "fill-hero";

  return (
    <DimGroup
      dim={props.dim}
      onPointerEnter={() => {
        props.onHover(r.name);
      }}
    >
      <HitRect height={bh} width={props.width} x={0} y={y(r.name)} />
      <text
        className={LABEL}
        x={props.labelX}
        y={props.stacked ? Math.round(middle) + STACK_NAME : cy}
        dy="0.34em"
        textAnchor={props.stacked ? "start" : "end"}
        fill="var(--hl-muted)"
      >
        {r.name}
      </text>
      <g className="fade" style={stagger(i)}>
        <line
          x1={Math.round(x(r.before))}
          x2={Math.round(x(r.after))}
          y1={cy}
          y2={cy}
          stroke="var(--hl-l5)"
          strokeWidth={2}
        />
        <Dot
          className="fill-l4"
          cx={Math.round(x(r.before))}
          cy={cy}
          size="sm"
        />
        <Dot className={ink} cx={Math.round(x(r.after))} cy={cy} size="md" />
        <Label
          middle
          voice="value"
          x={x(Math.max(r.before, r.after)) + VALUE_GAP}
          y={cy}
        >
          {props.delta(r.after - r.before)}
        </Label>
      </g>
    </DimGroup>
  );
};

/** The row whose value rose the most, if any rose. */
const worstRow = (rows: Row[]) => {
  const rise = Math.max(...rows.map((r) => r.after - r.before));

  return rows.find((r) => rise > 0 && r.after - r.before === rise)?.name;
};

/** Before (grey) → after (ink) per row; the biggest rise turns red. */
export const Dumbbell = (props: {
  rows: Row[];
  height: number;
  ticks: number[];
  /** Scale labels. */
  tickFormat: (v: number) => string;
  /** The change printed past each row's far dot. */
  deltaFormat: (v: number) => string;
  /** The measure's unit, printed once over the scale. */
  unit?: string;
  /** Names of the two ends, for the key: earlier, then later. */
  ends: [string, string];
  label: string;
}) => {
  const hover = useHover<string>();
  const worst = worstRow(props.rows);

  return (
    <Chart
      bottom={
        <Key
          className="mt-3"
          items={[
            { label: props.ends[0], tone: "fill-l4" },
            { label: props.ends[1], tone: "fill-hero" },
          ]}
        />
      }
    >
      {(width) => {
        const stacked = width < NARROW;

        const m = {
          bottom: 28,
          left: stacked
            ? 0
            : NAME_GAP + nameWidth(props.rows.map((r) => r.name)),
          top: props.unit === undefined ? 8 : UNIT_ROOM,
        };

        const h = props.height;
        const from = m.left + 16;

        const x = scaleLinear()
          .domain([props.ticks[0], props.ticks.at(-1) ?? props.ticks[0]])
          .range([
            from,
            from +
              scaleReach(props.rows, props.ticks, width, from, {
                delta: props.deltaFormat,
                tick: props.tickFormat,
              }),
          ]);

        const y = scaleBand()
          .domain(props.rows.map((r) => r.name))
          .range([m.top, h - m.bottom]);

        return (
          <ChartSvg
            height={h}
            label={props.label}
            leave={hover.clear}
            width={width}
          >
            <VGrid xs={props.ticks.map(x)} y0={m.top} y1={h - m.bottom} />
            {props.unit === undefined ? null : (
              <Label
                anchor="middle"
                voice="axis"
                x={x(props.ticks[0]) + sansWidth(props.unit) / 2}
                y={m.top - 10}
              >
                {props.unit}
              </Label>
            )}
            {thinTicks(
              props.ticks,
              x,
              labelGap(props.ticks.map(props.tickFormat))
            ).map((t) => (
              <Label
                anchor="middle"
                dy="0.71em"
                key={t}
                voice="axis"
                x={x(t)}
                y={h - m.bottom + 14}
              >
                {props.tickFormat(t)}
              </Label>
            ))}
            {props.rows.map((r, i) => (
              <DumbbellRow
                key={r.name}
                row={r}
                worst={r.name === worst}
                i={i}
                x={x}
                y={y}
                width={width}
                labelX={stacked ? x(props.ticks[0]) - 4 : m.left - NAME_GAP}
                stacked={stacked}
                dim={hover.dim(r.name)}
                delta={props.deltaFormat}
                onHover={(name) => {
                  hover.show(name);
                }}
              />
            ))}
          </ChartSvg>
        );
      }}
    </Chart>
  );
};
