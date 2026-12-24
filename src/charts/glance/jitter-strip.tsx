import { median, tickStep } from "d3-array";
import { scaleLinear } from "d3-scale";
import type { ScaleLinear } from "d3-scale";
import { useState } from "react";

import type { HeroContext } from "../../schema/hero";
import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { contextClass } from "../hero";
import { HeroDot } from "../hero-marks";
import { DimGroup, TipText } from "../hover";
import { Ring } from "../markers";
import { DOT, MARK_WEIGHT } from "../marks";
import type { DotSize } from "../marks";
import { FootNote } from "../plot-note";
import { VRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { noteSpace, stagger } from "../util";
import type { JitterGroup } from "./jitter-strip.data";
import { labelRoom, plain, textWidth } from "./util-a";

interface JitterStripProps extends NoteProps {
  data: JitterGroup[];
  height?: number;
  format?: (v: number) => string;
  /** Axis caption, e.g. "days after 21 March". */
  axisLabel?: string;
  /** Formats the labels on the scale; defaults to `format`. */
  tickFormat?: (v: number) => string;
  /** Unit for the tooltip noun when a record has no name, e.g. "year". */
  unit?: string;
  /** Index of the hero group (default the first: median and name in ink); a given one also inks its rings. */
  highlight?: number;
  /**
   * Records' names, from `names`: in every group that has one, that record is
   * a solid ink dot on a paper ring with its value above, and every group name
   * is in ink. No group is the highlight unless `highlight` is given.
   */
  hero?: string[];
  /** How the other records are drawn: a pale `grey` ring (default), or `opacity`, the ink at low opacity. */
  context?: HeroContext;
  /** Draw each group's median tick (default true). */
  median?: boolean;
  /** Responsive mode only: the width of the first render, before measuring. */
  initialWidth?: number;
  /** Fixed width in px. Giving it turns measuring off. */
  width?: number;
}

interface Hit {
  g: number;
  k: number;
  x: number;
  y: number;
}

interface BandProps {
  band: number;
  /** Ring size at rest: sm when narrow, md when wide. */
  dot: DotSize;
  g: number;
  /** Ink the rings of this group (the highlight). */
  hero: boolean;
  /** The hero row: its median a 2px ink tick and its name in ink. */
  heroRow: boolean;
  group: JitterGroup;
  hover: Hit | null;
  context: HeroContext | undefined;
  /** The hero records' ordinals in this group. */
  marked: number[];
  /** Name every group in ink: something is marked. */
  inkLabel: boolean;
  med: number | undefined;
  format: (v: number) => string;
  onEnter: (hit: Hit) => void;
  top: number;
  x: ScaleLinear<number, number>;
  labelX: number;
}

const oneDp = (v: number) => plain(Math.round(v * 10) / 10);

/** Gridlines at round steps, ending on the first one at or past the largest value. */
const gridTicks = (max: number) => {
  const step = tickStep(0, max, 4);

  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, k) => k * step);
};

interface Seat {
  x: number;
  y: number;
}

/**
 * A dot plot on a lattice: each value snaps to a column `pitch` px wide and
 * stacks outward from the band's centre line (centre, below, above, ...),
 * one ring per seat. Rows tighten when a column would outgrow the band.
 */
const seats = (
  px: number[],
  pitch: number,
  centre: number,
  room: number,
  /** Leftmost x a ring's centre may take: clear of the zero rule. */
  floor: number
): Seat[] => {
  const first = Math.ceil(floor / pitch);
  const cols = px.map((v) => Math.max(first, Math.round(v / pitch)));
  const counts = new Map<number, number>();

  for (const c of cols) {
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }

  const tallest = Math.max(1, ...counts.values());
  const row = Math.min(pitch, room / tallest);
  const used = new Map<number, number>();

  return cols.map((c) => {
    const j = used.get(c) ?? 0;
    used.set(c, j + 1);
    const step = Math.ceil(j / 2) * (j % 2 === 0 ? -1 : 1);

    return { x: c * pitch, y: centre + step * row };
  });
};

/** A hero record: a solid ink dot on a paper ring, a size up, its value above it. */
const MarkedDot = (p: {
  dot: DotSize;
  format: (v: number) => string;
  onEnter: (x: number, y: number) => void;
  seat: Seat;
  value: number;
}) => {
  const radius = DOT[p.dot === "sm" ? "md" : "lg"];

  return (
    <g className="pop">
      <HeroDot
        cx={p.seat.x}
        cy={p.seat.y}
        size={p.dot === "sm" ? "md" : "lg"}
        pointerEvents="visible"
        onPointerEnter={() => {
          p.onEnter(p.seat.x, p.seat.y - radius - 4);
        }}
      />
      <Label
        anchor="middle"
        className="fill-ink"
        voice="label"
        x={p.seat.x}
        y={p.seat.y - radius - 5}
      >
        {p.format(p.value)}
      </Label>
    </g>
  );
};

/** One group: its label, a dot per record jittered across the band, and a median tick. */
const Band = (p: BandProps) => {
  const radius = DOT[p.dot];
  const marked = new Set(p.marked);

  const lattice = seats(
    p.group.values.map((v) => p.x(v)),
    radius * 2 + 2,
    Math.round(p.top + p.band / 2),
    p.band * 0.9,
    p.x(0) + radius + 2
  );

  return (
    <DimGroup dim={p.hover !== null && p.hover.g !== p.g}>
      <Label
        className={p.heroRow || p.inkLabel ? "fill-ink" : undefined}
        dy="0.35em"
        muted={!p.heroRow && !p.inkLabel}
        voice="label"
        x={p.labelX}
        y={p.top + p.band / 2}
      >
        {p.group.label}
      </Label>
      {p.group.values.map((_, k) => {
        if (marked.has(k)) {
          return null;
        }

        const seat = lattice[k];
        const on = p.hover !== null && p.hover.g === p.g && p.hover.k === k;

        return (
          <Ring
            // Records carry no id; group + ordinal is their identity.
            key={`${p.group.label}-${String(k)}`}
            className={`pop ${on || p.hero ? "stroke-ink" : contextClass(p.context, "stroke")}`}
            style={stagger(k, "dense")}
            cx={seat.x}
            cy={seat.y}
            open
            size={on ? "lg" : p.dot}
            pointerEvents="visible"
            onPointerEnter={() => {
              p.onEnter({ g: p.g, k, x: seat.x, y: seat.y - radius - 4 });
            }}
          />
        );
      })}
      {p.med === undefined ? null : (
        <g className="fade" style={stagger(8 + p.g)}>
          {/* A paper edge parts the tick from the dots it stands in. */}
          {[
            { tone: "stroke-paper", weight: MARK_WEIGHT * 3 },
            {
              tone: p.heroRow ? "stroke-ink" : "stroke-l2",
              weight: MARK_WEIGHT,
            },
          ].map((l) => (
            <line
              className={l.tone}
              key={l.tone}
              x1={Math.round(p.x(p.med ?? 0))}
              x2={Math.round(p.x(p.med ?? 0))}
              y1={Math.round(p.top + p.band * 0.04)}
              y2={Math.round(p.top + p.band * 0.96)}
              strokeWidth={l.weight}
            />
          ))}
        </g>
      )}
      {p.marked.map((k) => (
        <MarkedDot
          dot={p.dot}
          format={p.format}
          key={`${p.group.label}-hero-${String(k)}`}
          onEnter={(x, y) => {
            p.onEnter({ g: p.g, k, x, y });
          }}
          seat={lattice[k]}
          value={p.group.values[k]}
        />
      ))}
    </DimGroup>
  );
};

/**
 * G15 One hollow ring per record, set on a lattice: values
 * snap to equal-pitch columns and stack outward from each band's centre
 * line, so pile-ups read as taller columns, evenly spaced, with no random
 * jitter. The hero row's median (the first group, or the highlight) is a
 * 2px ink tick; every other median is a 2px grey tick on a paper edge.
 */
export const JitterStrip = (props: JitterStripProps) => {
  const { data } = props;
  const height = props.height ?? 420;
  const format = props.format ?? oneDp;
  const unit = props.unit ?? "record";
  const tickFormat = props.tickFormat ?? format;
  const [hover, setHover] = useState<Hit | null>(null);
  const max = Math.max(...data.flatMap((d) => d.values));
  const medians = data.map((d) => median(d.values) ?? 0);
  const showMedian = props.median ?? true;
  const heroNames = new Set(props.hero);

  const markedOf = (d: JitterGroup) =>
    (d.names ?? []).flatMap((name, k) => (heroNames.has(name) ? [k] : []));

  const label = `Jitter strip: ${data
    .map((d, i) =>
      [
        `${d.label}, ${d.values.length} records`,
        showMedian ? `median ${format(medians[i])}` : null,
        ...markedOf(d).map(
          (k) => `${d.names?.[k] ?? ""} ${format(d.values[k])}`
        ),
      ]
        .filter((part) => part !== null)
        .join(", ")
    )
    .join("; ")}`;

  return (
    <Plot
      initialWidth={props.initialWidth}
      width={props.width}
      overlay={
        hover === null ? null : (
          <Tooltip x={hover.x} y={hover.y}>
            <TipText
              facts={[
                `${data[hover.g].names?.[hover.k] ?? `this ${unit}`} ${format(data[hover.g].values[hover.k])}`,
                ...(showMedian ? [`median ${format(medians[hover.g])}`] : []),
              ]}
              lead={data[hover.g].label}
            />
          </Tooltip>
        )
      }
    >
      {(width) => {
        const narrow = width < 480;
        const ticks = gridTicks(max);

        const m = {
          bottom: 40 + noteSpace(props.unitNote, width - 16, 16),
          // Room for the longest group name.
          left: labelRoom(data.map((d) => d.label)) + 10,
          // Half the last tick label hangs past its gridline.
          right: Math.ceil(
            textWidth(tickFormat(ticks.at(-1) ?? 0), "t-axis") / 2
          ),
          top: 10,
        };

        const x = scaleLinear()
          .domain([0, ticks.at(-1) ?? max])
          .range([m.left + 6, width - m.right]);

        const band = (height - m.top - m.bottom) / data.length;
        const floor = height - m.bottom;

        return (
          <ChartSvg
            height={height}
            label={label}
            leave={() => {
              setHover(null);
            }}
            width={width}
          >
            {ticks.map((t) => (
              <g key={t}>
                <VRule
                  kind={t === 0 ? "hairline" : "grid"}
                  x={x(t)}
                  y0={m.top}
                  y1={floor}
                />
                <Label anchor="middle" voice="axis" x={x(t)} y={floor + 16}>
                  {tickFormat(t)}
                </Label>
              </g>
            ))}
            {props.axisLabel === undefined ? null : (
              <Label anchor="end" voice="axis" x={width} y={floor + 34}>
                {props.axisLabel}
              </Label>
            )}
            {data.map((d, g) => (
              <Band
                key={d.label}
                band={band}
                dot={narrow ? "sm" : "md"}
                format={format}
                hero={props.highlight === g}
                heroRow={
                  (props.highlight ?? (props.hero === undefined ? 0 : -1)) === g
                }
                context={props.context}
                inkLabel={props.hero !== undefined}
                marked={markedOf(d)}
                g={g}
                group={d}
                hover={hover}
                labelX={0}
                med={showMedian ? medians[g] : undefined}
                onEnter={setHover}
                top={m.top + band * g}
                x={x}
              />
            ))}
            <FootNote height={height} text={props.unitNote} width={width} />
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
