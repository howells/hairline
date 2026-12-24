import { format as d3Format } from "d3-format";
import { scaleSqrt } from "d3-scale";
import { useState } from "react";

import { fmtDay, fmtMonth, monthTickLabels } from "../../lib/format";
import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { DimGroup, HitCircle, TipText } from "../hover";
import { FootNote } from "../plot-note";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { PixelLine } from "../texture";
import { noteSpace, sansWidth, stagger } from "../util";
import type { LaunchFanDatum } from "./launch-fan.data";
import { arcPath, clock } from "./util-a";
import { argMax } from "./util-b";

/** The time unit of a fan: launches, readings and rings count these. */
export type FanUnit = "month" | "week";

interface LaunchFanProps extends NoteProps {
  data: LaunchFanDatum[];
  /** The last week: where every spoke ends. Same as `periods`. */
  weeks?: number;
  /**
   * The last period, in `unit`s: where every spoke ends. Defaults to
   * `weeks`, else the latest period any datum reads.
   */
  periods?: number;
  /**
   * What `launch`, `weekly` and `periods` count. "month" (the default)
   * spaces rings every 3, 6 or 12 months by span; "week" every five weeks.
   */
  unit?: FanUnit;
  /**
   * The calendar date of a period: rings then read in the broadsheet style
   * ("Mar 2025 · Apr · May") and tooltips name the day (weeks) or month
   * (months). Without it periods read "W14" or "M14".
   */
  periodDate?: (period: number) => Date;
  height?: number;
  format?: (v: number) => string;
  /** The word before a spoke's first period in the tip: "arrived", "launched". */
  startWord?: string;
  /** The drawing's accessible title. */
  title?: string;
  /** Name of the spoke drawn in ink. Defaults to the largest. */
  highlight?: string;
}

interface FanTip {
  i: number;
  /** Periods since launch for a small dot; undefined for the launch dot. */
  week?: number;
}

/** A wide fan's tip anchor: the foot of the card, this far down the plot. */
const TIP_Y = 56;

/** A narrow fan has no open corner: its tip stands in this strip under it. */
const TIP_ROOM = 52;

interface FanLayout {
  a0: number;
  a1: number;
  angle: (i: number) => number;
  /** Lowest point of the fan's marks, just above its centre. */
  bottom: number;
  cx: number;
  cy: number;
  /** A small fan, where neighbouring rungs would crowd. */
  narrow: boolean;
  ringR: (w: number) => number;
  sizeR: (v: number) => number;
  /** Half-length of a weekly rung, by that week's reading. */
  rungR: (v: number) => number;
}

/** How far a spoke's name runs out from the last ring: its gap, then its text. */
const nameRun = (d: LaunchFanDatum) => 10 + sansWidth(d.name, 10.4);

const fanLayout = (
  width: number,
  height: number,
  data: LaunchFanDatum[],
  weeks: number,
  /** Widest ring label: the fan's centre keeps this much room on its left. */
  ringLabelW: number,
  /** Room kept below the fan for a footnote. */
  noteH: number
): FanLayout => {
  const a0 = 4;
  const a1 = 82;

  const angleOf = (i: number) =>
    data.length === 1
      ? (a0 + a1) / 2
      : a0 + ((a1 - a0) * i) / (data.length - 1);

  // Room above the last ring for the near-upright spoke names.
  const top = Math.max(
    58,
    ...data.map(
      (d, i) =>
        16 + sansWidth(d.name, 12) * Math.cos((angleOf(i) * Math.PI) / 180)
    )
  );

  // Radius of the last ring: fit the quarter fan plus its outer labels. The
  // fan spans `top` of labels above the last ring down to 0.04 R above centre.
  // The ring labels reach left of the centre; each name runs out along its
  // spoke, so the width allows a radius per name and the tightest one binds.
  const leftEdge = ringLabelW + 2;

  const reachOf = (R: number, i: number) => {
    const rad = (angleOf(i) * Math.PI) / 180;

    return (R + nameRun(data[i])) * Math.sin(rad) + 7 * Math.cos(rad);
  };

  const fitR = Math.min(
    ...data.map((d, i) => {
      const rad = (angleOf(i) * Math.PI) / 180;

      return (
        (width - leftEdge - 7 * Math.cos(rad)) / Math.sin(rad) - nameRun(d)
      );
    })
  );

  const R = Math.max(150, Math.min((height - top - 6 - noteH) / 0.96, fitR));
  const right = Math.max(...data.map((_, i) => reachOf(R, i)));
  const r0 = R * 0.2;

  const sizeR = scaleSqrt()
    .domain([0, Math.max(...data.map((d) => d.size))])
    .range([0, Math.min(11, R / 30)]);

  const weeklyMax = Math.max(1, ...data.flatMap((d) => d.weekly ?? [0]));

  return {
    a0,
    a1,
    angle: angleOf,
    bottom: R * 0.96 + top,
    cx: leftEdge + Math.max(0, (width - leftEdge - right) / 2),
    cy: R + top,
    narrow: R < 260,
    ringR: (w) => r0 + ((R - r0) * w) / weeks,
    rungR: (v) => 1.5 + 3.5 * Math.sqrt(v / weeklyMax),
    sizeR: (v) => sizeR(v),
  };
};

const fmtGrouped = d3Format(",.2~f");

/** The last period any datum reads: its launch, plus the readings after it. */
const lastPeriod = (data: LaunchFanDatum[]) =>
  Math.max(1, ...data.map((d) => d.launch + (d.weekly?.length ?? 1) - 1));

/** Periods between rings: five weeks, or 3, 6 or 12 months by span. */
const ringStep = (unit: FanUnit, periods: number) => {
  if (unit === "week") {
    return 5;
  }

  if (periods <= 18) {
    return 3;
  }

  return periods <= 48 ? 6 : 12;
};

const ringsOf = (unit: FanUnit, periods: number) => {
  const step = ringStep(unit, periods);

  return Array.from(
    { length: Math.floor(periods / step) },
    (_, k) => (k + 1) * step
  );
};

interface RingsProps {
  labels: string[];
  layout: FanLayout;
  rings: number[];
}

const Rings = (props: RingsProps) => {
  const { a0, a1, cx, cy, ringR } = props.layout;
  const { rings } = props;

  return (
    <g>
      {rings.map((w, k) => {
        const r = ringR(w);
        const [lx, ly] = clock(cx, cy, r, a0 - 4);

        return (
          <g className="fade" key={`ring-${w}`} style={stagger(k)}>
            <path
              className="grid-line shape-smooth"
              d={arcPath(cx, cy, r, a0 - 3, a1 + 2)}
              fill="none"
            />
            <Label anchor="end" middle voice="axis" x={lx - 2} y={ly}>
              {props.labels[k]}
            </Label>
          </g>
        );
      })}
    </g>
  );
};

interface SpokeProps {
  datum: LaunchFanDatum;
  dim: boolean;
  hero: boolean;
  i: number;
  /** A period that stays prominent: it opens a month, or sits on a ring. */
  isMajor: (period: number) => boolean;
  layout: FanLayout;
  onTip: (tip: FanTip) => void;
  weeks: number;
}

const Spoke = (props: SpokeProps) => {
  const { datum, dim, hero, i, isMajor, layout, onTip, weeks } = props;
  const { angle, cx, cy, ringR, rungR, sizeR } = layout;
  const a = angle(i);
  const start = Math.max(0, datum.launch);
  const [bx, by] = clock(cx, cy, ringR(start), a);
  const [ex, ey] = clock(cx, cy, ringR(weeks), a);
  const [tx, ty] = clock(cx, cy, ringR(weeks) + 10, a);

  const since = Array.from(
    { length: Math.max(0, weeks - start) },
    (_, w) => w + 1
  );

  const fallback = Math.max(...(datum.weekly ?? [1])) * 0.3;

  return (
    <DimGroup
      dim={dim}
      onPointerEnter={() => {
        onTip({ i });
      }}
    >
      <line
        stroke="transparent"
        strokeWidth={14}
        x1={bx}
        x2={ex}
        y1={by}
        y2={ey}
      />
      <line
        className="draw stroke-rule"
        pathLength={1}
        strokeWidth={1}
        style={stagger(i, "mark")}
        x1={bx}
        x2={ex}
        y1={by}
        y2={ey}
      />
      {since.map((w) => {
        const [x, y] = clock(cx, cy, ringR(start + w), a);
        const major = isMajor(start + w);

        // A narrow fan has no room for every rung: the majors stay, and every
        // other minor one, shorter and paler.
        if (layout.narrow && !major && w % 2 === 1) {
          return null;
        }

        const minor = layout.narrow && !major;
        // A rung across the spoke: perpendicular, as long as the reading.
        const half = rungR(datum.weekly?.[w] ?? fallback) * (minor ? 0.6 : 1);
        const ux = Math.cos((a * Math.PI) / 180);
        const uy = Math.sin((a * Math.PI) / 180);

        return (
          <g
            className="fade"
            key={`${datum.name}-w${w}`}
            onPointerEnter={() => {
              onTip({ i, week: w });
            }}
            style={stagger(i * 3 + w, "dense")}
          >
            <HitCircle cx={x} cy={y} r={5} />
            <PixelLine
              tone={minor ? "fill-l5" : "fill-l3"}
              x0={x - ux * half}
              x1={x + ux * half}
              y0={y - uy * half}
              y1={y + uy * half}
            />
          </g>
        );
      })}
      <circle
        className={`pop ${hero ? "fill-hero stroke-hero" : "fill-paper stroke-l3"}`}
        cx={bx}
        cy={by}
        r={sizeR(datum.size)}
        strokeWidth={1.5}
        style={stagger(i, "mark")}
      />
      <Label
        middle
        muted={!hero}
        order={i}
        tier="mark"
        transform={`translate(${tx},${ty}) rotate(${a - 90})`}
        voice="label"
      >
        {datum.name}
      </Label>
    </DimGroup>
  );
};

const UNIT_WORD = { month: "month", week: "week" } as const;
const UNIT_TAG = { month: "M", week: "W" } as const;

/**
 * L1 Spring arrivals. One spoke per entity, fanned through a quarter turn and
 * ordered by arrival. Distance along the spoke is time: the big dot sits at the
 * arrival week or month (area = peak reading), and a 1px rung crosses the spoke
 * at every one since, as long as that period's reading.
 */
export const LaunchFan = (props: LaunchFanProps) => {
  const data = props.data.toSorted((a, b) => a.launch - b.launch);

  const { periodDate } = props;
  const unit = props.unit ?? "month";
  const weeks = props.periods ?? props.weeks ?? lastPeriod(data);
  const startWord = props.startWord ?? "from";
  const height = props.height ?? 460;
  const format = props.format ?? fmtGrouped;
  const word = UNIT_WORD[unit];
  const stamp = unit === "week" ? fmtDay : fmtMonth;

  const name = (n: number) =>
    periodDate === undefined ? `${UNIT_TAG[unit]}${n}` : stamp(periodDate(n));

  const rings = ringsOf(unit, weeks);

  const ringLabels =
    periodDate === undefined
      ? rings.map(name)
      : monthTickLabels(rings.map(periodDate));

  const ringLabelW = Math.max(0, ...ringLabels.map((l) => sansWidth(l, 11)));
  const [tip, setTip] = useState<FanTip | null>(null);

  const isMajor = (period: number) =>
    periodDate === undefined
      ? period % ringStep(unit, weeks) === 0
      : periodDate(period).getUTCMonth() !==
        periodDate(period - 1).getUTCMonth();

  const hero =
    props.highlight ?? data.at(argMax(data.map((d) => d.size)))?.name;

  const tipText = (t: FanTip) => {
    const d = data[t.i];

    if (t.week === undefined) {
      return `peak ${format(d.size)}`;
    }

    return `${name(d.launch + t.week)} · ${format(d.weekly?.[t.week] ?? 0)}`;
  };

  return (
    <Plot>
      {(width) => {
        const noteH = noteSpace(props.unitNote, width - 16, 30);
        const layout = fanLayout(width, height, data, weeks, ringLabelW, noteH);
        // On narrow screens the fan is width-bound: drop the unused height.
        const svgH = Math.min(height, Math.round(layout.bottom + 6 + noteH));
        const strip = layout.narrow ? TIP_ROOM : 0;

        return (
          <div className="relative">
            <ChartSvg
              height={svgH + strip}
              label={`Fan of spokes: ${data.map((d) => `${d.name} ${startWord} ${name(d.launch)}, peak ${format(d.size)}`).join("; ")}`}
              leave={() => {
                setTip(null);
              }}
              title={
                props.title ?? `First ${word} and peak of each, one spoke each`
              }
              width={width}
            >
              <Rings labels={ringLabels} layout={layout} rings={rings} />
              {data.map((d, i) => (
                <Spoke
                  datum={d}
                  dim={tip !== null && tip.i !== i}
                  hero={hero === d.name}
                  i={i}
                  isMajor={isMajor}
                  key={d.name}
                  layout={layout}
                  onTip={setTip}
                  weeks={weeks}
                />
              ))}
              <FootNote height={svgH} text={props.unitNote} width={width} />
            </ChartSvg>
            {tip === null ? null : (
              // Past the fan, or under a narrow one: never over its names.
              <Tooltip x={width} y={layout.narrow ? svgH + strip : TIP_Y}>
                <TipText
                  facts={[
                    `${startWord} ${name(data[tip.i].launch)}`,
                    tipText(tip),
                  ]}
                  lead={data[tip.i].name}
                />
              </Tooltip>
            )}
          </div>
        );
      }}
    </Plot>
  );
};
