import { scaleLinear } from "d3-scale";
import type { ScaleLinear } from "d3-scale";
import type { PointerEvent } from "react";

import { crisp } from "../axes";
import { Chart } from "../core";
import { useHover } from "../hooks";
import { DimGroup } from "../hover";
import { Dot } from "../markers";
import { DOT, MARK_WEIGHT, TICK as TICK_LEN } from "../marks";
import { LABEL, POINT } from "../roles";
import { HRule, VGrid } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { stagger } from "../util";
import { nameWidth } from "./room";
import { labelGap, thinTicks } from "./thin-ticks";

export interface StripStation {
  /** The row it sits in. */
  group: string;
  /** Its name; unique within the chart. */
  name: string;
  /** Where it falls on the scale. */
  value: number;
}

interface GroupRow {
  name: string;
  stations: StripStation[];
  median: number;
}

interface StationStripProps {
  stations: StripStation[];
  ticks: number[];
  /** Scale labels and the readouts. */
  format: (v: number) => string;
  /** Scale labels. Defaults to `format`. */
  tickFormat?: (v: number) => string;
  /** The heading over the median column. */
  medianTitle: string;
  height: number;
  label: string;
}

const median = (values: number[]) => {
  const v = values.toSorted((a, b) => a - b);
  const mid = Math.floor(v.length / 2);

  return v.length % 2 === 1 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
};

/** One row per group, highest median first. */
const groupRows = (stations: StripStation[]): GroupRow[] => {
  const names = [...new Set(stations.map((e) => e.group))];

  return names
    .map((name) => {
      const own = stations.filter((e) => e.group === name);

      return { median: median(own.map((e) => e.value)), name, stations: own };
    })
    .toSorted((a, b) => b.median - a.median);
};

/** Gap between a row's name and the plot, px. */
const NAME_GAP = 20;

/** Room at the right for each row's median, px. */
const MEDIAN_W = 60;

/** Room above the plot for the median column's name, px. */
const TOP = 22;

/** Height of a row's median tick, px. */
const TICK_H = TICK_LEN.md;

/** Clear space between a row's dots and its median tick, px. */
const TICK_GAP = 3;

/** Room under a row's first dots and over its tick, px. */
const ROW_PAD = 10;

/** Under this width, px, dots shrink so fewer of them pile up. */
const NARROW = 480;

interface Frame {
  width: number;
  height: number;
  m: { bottom: number; left: number; right: number; top: number };
  x: ScaleLinear<number, number>;
  dot: "sm" | "xs";
  rows: Map<string, Placed>;
}

/** Where a station's dot is drawn. */
interface Spot {
  cx: number;
  cy: number;
  name: string;
}

/** A row's place down the plot, and its dots. */
interface Placed {
  top: number;
  height: number;
  /** The line its first dots, its name and its median value sit on. */
  base: number;
  /** The top of its highest stack of dots. */
  crest: number;
  dots: Map<string, Spot>;
}

type Tone = "hero" | "rest";

/** Ink for the hero row, one grey for the rest. */
const TONE: Record<Tone, { dot: string; tick: string; value: string }> = {
  hero: { dot: "fill-hero", tick: "fill-hero", value: "fill-ink" },
  rest: { dot: "fill-l3", tick: "fill-l2", value: "fill-muted" },
};

/**
 * The station under the pointer: the row's band is the target, and within
 * it the nearest dot, so every row is a full-height hit area.
 */
const nearestIn = (frame: Frame, px: number, py: number) => {
  const row = [...frame.rows.values()].find(
    (r) => py >= r.top && py < r.top + r.height
  );

  if (row === undefined) {
    return null;
  }

  const dist = (d: Spot) => Math.hypot(d.cx - px, d.cy - py);

  return [...row.dots.values()].toSorted((a, b) => dist(a) - dist(b))[0].name;
};

/**
 * A row's dots in columns one dot wide: stations that would overlap stand in
 * one column, stacked up from the baseline, so they can be counted.
 */
const stackRow = (row: GroupRow, x: (v: number) => number, pitch: number) => {
  const counts = new Map<number, number>();

  const dots = row.stations
    .toSorted((a, b) => a.value - b.value)
    .map((station) => {
      const column = Math.round((x(station.value) - x(0)) / pitch);
      const level = counts.get(column) ?? 0;
      counts.set(column, level + 1);

      return { cx: Math.round(x(0)) + column * pitch, level, station };
    });

  return { depth: Math.max(...counts.values()), dots };
};

/**
 * Rows down the plot, each as tall as its stacks need, with any height left
 * over shared between them.
 */
const placeRows = (
  rows: GroupRow[],
  x: (v: number) => number,
  dot: "sm" | "xs",
  room: number
) => {
  const pitch = DOT[dot] * 2 + 1;

  const stacked = rows.map((row) => {
    const stack = stackRow(row, x, pitch);
    const rise = (stack.depth - 1) * pitch + DOT[dot];
    const need = rise + TICK_GAP + TICK_H + ROW_PAD * 2;

    return { ...stack, need, rise, row };
  });

  const total = stacked.reduce((sum, r) => sum + r.need, 0);
  const spare = Math.max(0, room - total) / rows.length;
  const placed = new Map<string, Placed>();
  let top = TOP;

  for (const r of stacked) {
    const height = r.need + spare;
    const base = crisp(top + height - ROW_PAD);

    placed.set(r.row.name, {
      base,
      crest: base - r.rise,
      dots: new Map(
        r.dots.map((d) => [
          d.station.name,
          { cx: d.cx, cy: base - d.level * pitch, name: d.station.name },
        ])
      ),
      height,
      top,
    });
    top += height;
  }

  return { bottom: top, placed };
};

/** One station: a dot, with its name and value while hovered. */
const StationDot = (props: {
  station: StripStation;
  format: (v: number) => string;
  frame: Frame;
  spot: Spot;
  tone: Tone;
  active: boolean;
}) => {
  const { frame, spot, station: e } = props;
  const { cx, cy } = spot;
  // Near the right edge the label runs leftward from the dot.
  const anchor = cx > frame.width - frame.m.right - 60 ? "end" : "middle";

  return (
    <g>
      <Dot
        className={`${POINT} ${TONE[props.tone].dot}`}
        cx={cx}
        cy={cy}
        size={props.active ? "md" : frame.dot}
      />
      {props.active && (
        <Label
          anchor={anchor}
          voice="value"
          x={anchor === "end" ? cx + 6 : cx}
          y={cy - 10}
        >
          {e.name} {props.format(e.value)}
        </Label>
      )}
    </g>
  );
};

/** A group: its name, a rule spanning its stations, the dots, its median. */
const StripRow = (props: {
  row: GroupRow;
  i: number;
  format: (v: number) => string;
  frame: Frame;
  tone: Tone;
  active: string | null;
  dim: boolean;
}) => {
  const { frame, row } = props;
  const { m, width, x } = frame;
  const placed = frame.rows.get(row.name);

  if (placed === undefined) {
    return null;
  }

  // The range is a 1px rule on the half pixel; the first dots centre on it.
  const { base, crest, dots } = placed;
  const cxs = [...dots.values()].map((d) => d.cx);
  const tone = TONE[props.tone];

  // The hovered dot is drawn last, so its name stands over its neighbours.
  const ordered = row.stations.toSorted(
    (a, b) => Number(a.name === props.active) - Number(b.name === props.active)
  );

  return (
    <DimGroup className="fade" dim={props.dim} style={stagger(props.i)}>
      <text
        className={LABEL}
        x={m.left - NAME_GAP}
        y={base}
        dy="0.34em"
        textAnchor="end"
        fill="var(--hl-muted)"
      >
        {row.name}
      </text>
      <HRule kind="rule" x0={Math.min(...cxs)} x1={Math.max(...cxs)} y={base} />
      <rect
        className={tone.tick}
        x={Math.round(x(row.median)) - MARK_WEIGHT / 2}
        y={Math.floor(crest) - TICK_GAP - TICK_H}
        width={MARK_WEIGHT}
        height={TICK_H}
      />
      {ordered.map((e) => {
        const spot = dots.get(e.name);

        return spot === undefined ? null : (
          <StationDot
            key={e.name}
            station={e}
            format={props.format}
            frame={frame}
            spot={spot}
            tone={props.tone}
            active={e.name === props.active}
          />
        );
      })}
      <Label
        anchor="end"
        className={tone.value}
        middle
        voice="value"
        x={width}
        y={base}
      >
        {props.format(row.median)}
      </Label>
    </DimGroup>
  );
};

/** The scale along the bottom and the median column's name. */
const StripAxes = (props: {
  frame: Frame;
  ticks: number[];
  tickFormat: (v: number) => string;
  medianTitle: string;
}) => {
  const { height: h, m, width, x } = props.frame;

  return (
    <>
      <VGrid xs={props.ticks.map(x)} y0={m.top} y1={h - m.bottom} />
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
          y={h - m.bottom + 12}
        >
          {props.tickFormat(t)}
        </Label>
      ))}
      <Label anchor="end" voice="axis" x={width} y={m.top - 10}>
        {props.medianTitle}
      </Label>
    </>
  );
};

const makeFrame = (
  props: StationStripProps,
  rows: GroupRow[],
  width: number
): Frame => {
  const m = {
    bottom: 28,
    left:
      NAME_GAP +
      nameWidth(
        rows.map((r) => r.name),
        0.97
      ),
    right: MEDIAN_W,
    top: TOP,
  };

  const x = scaleLinear()
    .domain([0, props.ticks.at(-1) ?? 0])
    .range([m.left, width - m.right - 12]);

  const dot = width < NARROW ? "xs" : "sm";

  const { bottom, placed } = placeRows(
    rows,
    x,
    dot,
    props.height - TOP - m.bottom
  );

  return { dot, height: bottom + m.bottom, m, rows: placed, width, x };
};

/**
 * Every station on one scale, one row per group, highest median first: each
 * group's stations as dots along a rule, those that would overlap stacked, its
 * median ticked over them and printed. The row with the highest median is
 * inked. The chart grows past `height` if the stacks need it.
 */
export const StationStrip = (props: StationStripProps) => {
  const hover = useHover<string>();
  const rows = groupRows(props.stations);

  const hoverRow =
    props.stations.find((e) => e.name === hover.key)?.group ?? null;

  const tickFormat = props.tickFormat ?? props.format;

  return (
    <Chart>
      {(width) => {
        const frame = makeFrame(props, rows, width);

        return (
          <ChartSvg
            height={frame.height}
            label={props.label}
            leave={hover.clear}
            onPointerMove={(e: PointerEvent<SVGSVGElement>) => {
              const r = e.currentTarget.getBoundingClientRect();

              hover.set(
                nearestIn(frame, e.clientX - r.left, e.clientY - r.top)
              );
            }}
            width={width}
          >
            <StripAxes
              frame={frame}
              ticks={props.ticks}
              tickFormat={tickFormat}
              medianTitle={props.medianTitle}
            />
            {rows.map((row, i) => (
              <StripRow
                key={row.name}
                row={row}
                i={i}
                format={props.format}
                frame={frame}
                tone={i === 0 ? "hero" : "rest"}
                active={hover.key}
                dim={hoverRow !== null && hoverRow !== row.name}
              />
            ))}
          </ChartSvg>
        );
      }}
    </Chart>
  );
};
