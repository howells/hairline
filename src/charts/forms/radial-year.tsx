import { scaleLinear } from "d3-scale";
import { curveCatmullRomClosed, lineRadial } from "d3-shape";
import type { PointerEvent } from "react";

import { fmtMonth, fmtNumber, monthTickLabels } from "../../lib/format";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { TipText } from "../hover";
import { Dot } from "../markers";
import { RING_STEP } from "../marks";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { DotRing, Hatch, PlateLabel } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { stagger } from "../util";
import type { MonthValue } from "./radial-year.data";
import { angleOf, polar } from "./year-geometry";
import { YearKey } from "./year-key";

/** Room outside the outer ring for the month names. */
const EDGE = 30;

interface DialProps {
  data: MonthValue[];
  format: (v: number) => string;
  formatTick: (v: number) => string;
  hover: number | null;
  /** Tie the hovered month to the tip card in the corner. */
  leader: boolean;
  r: (v: number) => number;
  rings: number[];
  outer: number;
}

/** Ring values sit this far off their rings, and this far clear of the shape. */
const RING_INSET = 10;
const RING_CLEAR = 12;

/**
 * A dial under this size has no corner for the tip card: the card reads in a
 * strip under it, with no leader. LEAD is half the card's width, so it sits
 * about the middle.
 */
const SMALL = 380;
const TIP_STRIP = 48;
const LEAD = 74;

/** How far in from its corner the tip's leader stops. */
const CORNER = { x: 40, y: 48 };

/**
 * The year's radius half a month past month `k`: the midpoint of the smooth
 * curve between it and the next.
 */
const yearRadiusAfter = (props: DialProps, k: number) => {
  const n = props.data.length;

  const at = (i: number) => {
    const m = (i + n) % n;

    return polar(angleOf(m, n), props.r(props.data[m].value));
  };

  const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];

  return Math.hypot(
    (9 * (b.x + c.x) - a.x - d.x) / 16,
    (9 * (b.y + c.y) - a.y - d.y) / 16
  );
};

/**
 * A ring value's distance from the centre at a half month: just inside its
 * ring, or just outside it where the year's outline covers the inside. The
 * outer ring's stays in, clear of the month names.
 */
const ringLabelRadius = (props: DialProps, v: number, year: number) => {
  const inside = props.r(v) - RING_INSET;
  const outer = props.r(v) >= props.outer;

  return outer || inside - year >= RING_CLEAR
    ? inside
    : props.r(v) + RING_INSET;
};

/**
 * Where the ring values go: the half month, between two month names, where
 * every one of them stands furthest outside the year's shape.
 */
const ringLabels = (props: DialProps) => {
  const n = props.data.length;

  const options = Array.from({ length: n }, (_, k) => {
    const year = yearRadiusAfter(props, k);
    const at = props.rings.map((v) => ringLabelRadius(props, v, year));

    return {
      angle: angleOf(k + 0.5, n),
      at,
      clear: Math.min(...at.map((r) => r - year)),
    };
  });

  return options.toSorted((a, b) => b.clear - a.clear)[0];
};

/**
 * Evenly dotted rings, the chart's one dotted system, with their values along
 * the clearest half month; months round the edge.
 */
const Furniture = (props: DialProps) => {
  const n = props.data.length;
  const names = monthTickLabels(props.data.map((d) => d.date));
  const line = ringLabels(props);

  return (
    <g>
      {props.rings.map((v, k) => {
        const at = polar(line.angle, line.at[k]);

        return (
          <g key={v}>
            <DotRing
              cx={0}
              cy={0}
              r={props.r(v)}
              step={RING_STEP.guide}
              tone="fill-l4"
            />
            <PlateLabel
              className="t-axis"
              text={props.formatTick(v)}
              x={at.x}
              y={at.y}
            />
          </g>
        );
      })}
      {props.data.map((d, i) => {
        const p = polar(angleOf(i, n), props.outer + EDGE / 2);

        return (
          <Label
            anchor="middle"
            key={d.date.toISOString()}
            middle
            voice={props.hover === i ? "label" : "axis"}
            x={p.x}
            y={p.y}
          >
            {names[i]}
          </Label>
        );
      })}
    </g>
  );
};

/** The closed year as one smooth path. */
const yearPath = (props: DialProps) =>
  lineRadial<MonthValue>()
    .curve(curveCatmullRomClosed.alpha(0.5))
    .angle((_, i) => angleOf(i, props.data.length))
    .radius((d) => props.r(d.value))(props.data) ?? "";

/** The year's area, hatched on paper; the rings are drawn over it. */
const YearFill = (props: DialProps & { hatch: string }) => (
  <path className="fade" d={yearPath(props)} fill={paint(props.hatch)} />
);

/** The year's outline, the peak in ink with its value, the hovered month as a dot. */
const Trace = (props: DialProps & { peak: number }) => {
  const n = props.data.length;
  const path = yearPath(props);
  const corner = props.outer + EDGE;
  const peak = props.data[props.peak];
  const pp = polar(angleOf(props.peak, n), props.r(peak.value));

  const hp =
    props.hover === null
      ? null
      : polar(angleOf(props.hover, n), props.r(props.data[props.hover].value));

  return (
    <g>
      <path
        className="draw stroke-l3 stroke-medium cap-round fill-none"
        d={path}
        pathLength={1}
      />
      {hp === null ? null : (
        <g>
          {props.leader ? (
            <line
              className="rule shape-smooth"
              x1={hp.x}
              x2={Math.sign(hp.x || 1) * (corner - CORNER.x)}
              y1={hp.y}
              y2={Math.sign(hp.y || 1) * (corner - CORNER.y)}
            />
          ) : null}
          <Dot className="fill-l2" cx={hp.x} cy={hp.y} size="sm" />
        </g>
      )}
      <Dot
        className="pop fill-hero"
        cx={pp.x}
        cy={pp.y}
        size="md"
        style={stagger(4, "series")}
      />
      <Label
        anchor={pp.x >= 0 ? "start" : "end"}
        dx={pp.x >= 0 ? 10 : -10}
        middle
        order={4}
        tier="series"
        voice="value"
        x={pp.x}
        y={pp.y}
      >
        {props.format(peak.value)}
      </Label>
    </g>
  );
};

interface RadialYearProps {
  data: MonthValue[];
  /** How a value prints; a grouped number by default. */
  format?: (v: number) => string;
  /** How a ring's value prints; `format` by default. */
  formatTick?: (v: number) => string;
  /** Draw one month large above the chart, its parts named (default true). */
  glyphKey?: boolean;
  /** What a month's value measures, said after it in the key. */
  measure?: string;
  /** The accessible name. */
  title?: string;
}

/**
 * O7 Year in the round. Twelve months as one closed, hatched shape under
 * evenly dotted rings; the peak month is the single ink mark, with its value.
 */
export const RadialYear = (props: RadialYearProps) => {
  const { data } = props;
  const hover = useHover<number>();
  const hatch = useTextureIds("year")("hatch");
  const format = props.format ?? fmtNumber;
  const formatTick = props.formatTick ?? format;
  const values = data.map((d) => d.value);
  const peak = values.indexOf(Math.max(...values));

  return (
    <Plot
      overlay={
        hover.at === null ? null : (
          <Tooltip place="beside" x={hover.at.x} y={hover.at.y}>
            <TipText
              facts={[format(data[hover.at.key].value)]}
              lead={fmtMonth(data[hover.at.key].date)}
            />
          </Tooltip>
        )
      }
    >
      {(width) => {
        const size = Math.min(width, 460);
        const outer = size / 2 - EDGE;

        const scale = scaleLinear()
          .domain([0, Math.max(...values)])
          .nice(3)
          .range([0, outer]);

        const rings = scale.ticks(3).filter((v) => v > 0);
        const cx = Math.round(width / 2);
        const cy = Math.round(size / 2);

        const label =
          props.title ??
          `Values by month: highest ${format(data[peak].value)} in ${fmtMonth(data[peak].date)}`;

        const onMove = (e: PointerEvent<SVGSVGElement>) => {
          const box = e.currentTarget.getBoundingClientRect();
          const dx = e.clientX - box.left - cx;
          const dy = e.clientY - box.top - cy;
          const turn = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);

          const i =
            Math.round((turn / (Math.PI * 2)) * data.length) % data.length;

          const p = polar(angleOf(i, data.length), scale(data[i].value));
          // The tip stands outside the ring, in the dial's corner on the
          // month's side; a leader ties it to the month. It is placed in the whole frame, which the key shares.
          const frame = e.currentTarget.parentElement?.getBoundingClientRect();
          const above = frame === undefined ? 0 : box.top - frame.top;

          if (size < SMALL) {
            hover.show(i, cx - LEAD, above + size + TIP_STRIP / 2);
          } else {
            hover.show(
              i,
              cx + Math.sign(p.x || 1) * (size / 2),
              above + cy + Math.sign(p.y || 1) * (size / 2)
            );
          }
        };

        const dial: DialProps = {
          data,
          format,
          formatTick,
          hover: hover.key,
          leader: size >= SMALL,
          outer: scale(scale.domain()[1]),
          r: scale,
          rings,
        };

        return (
          <>
            {props.glyphKey === false ? null : (
              <div className="mx-auto" style={{ width: size }}>
                <YearKey
                  data={data}
                  format={format}
                  formatTick={formatTick}
                  measure={props.measure}
                  width={size}
                />
              </div>
            )}
            <ChartSvg
              className="touch-pan-y"
              height={size < SMALL ? size + TIP_STRIP : size}
              label={label}
              leave={hover.clear}
              onPointerMove={onMove}
              width={width}
            >
              <defs>
                <Hatch id={hatch} tone="fill-l5" />
              </defs>
              <g transform={`translate(${cx} ${cy})`}>
                <YearFill {...dial} hatch={hatch} />
                <Furniture {...dial} />
                <Trace {...dial} peak={peak} />
              </g>
            </ChartSvg>
          </>
        );
      }}
    </Plot>
  );
};
