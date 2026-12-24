import { useState } from "react";
import type { PointerEvent } from "react";

import { fmtNumber, yearTickLabels } from "../../lib/format";
import { Plot, Tooltip } from "../core";
import { DimGroup } from "../hover";
import { HRule, VRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { CrossHatch, Hatch } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { clamp, ranks, sansWidth, stagger } from "../util";
import type { FeatureUse } from "./feature-rank.data";

const TOP = 40;

/** One rank per row: a 44px-plus touch row. */
const ROW = 64;
const LEFT = 20;
const GAP = 12;

/** Half a tread, as a share of its quarter's column. */
const TREAD = 0.3;

/** The thickest band, for the largest area, in whole px (even). */
const BAND_MAX = 22;

const ORDINAL = ["1st", "2nd", "3rd"];
const fmtRank = (r: number) => ORDINAL.at(r) ?? `${r + 1}th`;

interface Hover {
  f: number;
  q: number;
}

interface Layout {
  cx: (q: number) => number;
  half: number;
  /** Half a band's thickness for an area: whole px. */
  thick: (v: number) => number;
  x0: number;
  x1: number;
  y: (r: number) => number;
}

/** How the values print and what the columns and the unit are called. */
interface Words {
  format: (v: number) => string;
  periods: string[];
  unit: string | undefined;
}

const layoutOf = (data: FeatureUse[], width: number, words: Words): Layout => {
  const nameW = Math.max(...data.map((d) => sansWidth(d.feature, 12)));

  const valueW = Math.max(
    sansWidth(words.unit ?? "", 11),
    ...data.map((d) => sansWidth(words.format(d.weekly.at(-1) ?? 0), 12))
  );

  const vMax = Math.max(...data.flatMap((d) => d.weekly));
  const x0 = LEFT;
  const x1 = width - (GAP + nameW + GAP + valueW);
  const col = (x1 - x0) / words.periods.length;

  return {
    cx: (q) => x0 + (q + 0.5) * col,
    half: col * TREAD,
    thick: (v) => Math.max(2, Math.round(((BAND_MAX / 2) * v) / vMax)),
    x0,
    x1,
    y: (r) => Math.round(TOP + r * ROW),
  };
};

/** The tread ends: each quarter holds its row from `a` to `b`. */
const treads = (rank: number[], lay: Layout) =>
  rank.map((r, q) => ({
    a: Math.round(lay.cx(q) - lay.half),
    b:
      q === rank.length - 1
        ? Math.round(lay.x1)
        : Math.round(lay.cx(q) + lay.half),
    y: lay.y(r),
  }));

/**
 * One edge of a band, left to right: `side` -1 for the top, 1 for the bottom.
 * Edges sit half a pixel in, so the 1px outline is crisp on the treads. Where
 * a crop holds its row, its thickness steps at the quarter's bar line; where
 * it changes rows, the edge runs straight to the next tread.
 */
const bandEdge = (
  rank: number[],
  weekly: number[],
  lay: Layout,
  side: number
) => {
  const ts = treads(rank, lay).map((t, q) => ({
    ...t,
    e: t.y + side * (lay.thick(weekly[q]) - 0.5),
  }));

  return ts.flatMap((t, q) => {
    const next = ts.at(q + 1);
    const tread = [`${t.a},${t.e}`, `${t.b},${t.e}`];

    if (next === undefined || next.y !== t.y || next.e === t.e) {
      return tread;
    }

    const mid = Math.round((t.b + next.a) / 2);

    return [...tread, `${mid},${t.e}`, `${mid},${next.e}`];
  });
};

/** The band: the track as a ribbon whose thickness follows area. */
const bandPath = (rank: number[], weekly: number[], lay: Layout) => {
  const top = bandEdge(rank, weekly, lay, -1);
  const bottom = bandEdge(rank, weekly, lay, 1).toReversed();

  return `M${[...top, ...bottom].join(" L")}Z`;
};

interface TrackProps {
  datum: FeatureUse;
  dim: boolean;
  format: (v: number) => string;
  hero: boolean;
  i: number;
  lay: Layout;
  rank: number[];
  tex: (name: string) => string;
  width: number;
}

/**
 * One crop: its band across the year, engraved on paper so it covers the
 * bands it crosses, and its name and Q4 value at the end.
 */
const Track = ({
  datum,
  dim,
  format,
  hero,
  i,
  lay,
  rank,
  tex,
  width,
}: TrackProps) => {
  const last = rank.at(-1) ?? 0;
  const y = lay.y(last);

  return (
    <DimGroup dim={dim}>
      <path
        className={`grow-x ${hero ? "stroke-ink" : "stroke-l3"}`}
        d={bandPath(rank, datum.weekly, lay)}
        fill={paint(tex(hero ? "hero" : "band"))}
        strokeLinejoin="miter"
        strokeWidth={1}
        style={stagger(i, "series")}
      />
      <Label
        middle
        muted={!hero}
        order={i + 8}
        voice="label"
        x={lay.x1 + GAP}
        y={y}
      >
        {datum.feature}
      </Label>
      <Label
        anchor="end"
        middle
        muted={!hero}
        order={i + 8}
        voice="value"
        x={width}
        y={y}
      >
        {format(datum.weekly.at(-1) ?? 0)}
      </Label>
    </DimGroup>
  );
};

/** Years as year ticks ("1984 94 04"); any other names as they are. */
const tickText = (periods: string[]) =>
  periods.every((p) => /^\d{4}$/u.test(p))
    ? yearTickLabels(periods.map((p) => new Date(`${p}-01-01T00:00:00Z`)))
    : periods;

/**
 * The staff: one solid hairline per rank, a bar line between quarters, rank
 * numbers at the left and quarters on top.
 */
const Staff = ({
  count,
  lay,
  periods,
}: {
  count: number;
  lay: Layout;
  periods: string[];
}) => (
  <g>
    {periods.slice(1).map((q, k) => (
      <VRule
        key={q}
        kind="grid"
        x={(lay.cx(k) + lay.cx(k + 1)) / 2}
        y0={lay.y(0) - 14}
        y1={lay.y(count - 1) + 14}
      />
    ))}
    {tickText(periods).map((q, k) => (
      <Label anchor="middle" key={periods[k]} voice="axis" x={lay.cx(k)} y={14}>
        {q}
      </Label>
    ))}
    {Array.from({ length: count }, (_, r) => (
      <g key={`rank-${r + 1}`}>
        <HRule kind="grid" x0={Math.round(lay.x0)} x1={lay.x1} y={lay.y(r)} />
        <Label middle voice="axis" x={0} y={lay.y(r)}>
          {r + 1}
        </Label>
      </g>
    ))}
  </g>
);

interface FeatureRankProps {
  data: FeatureUse[];
  /** How a value prints; a grouped number by default. */
  format?: (v: number) => string;
  /** The columns' names, one a value: years, quarters. */
  periods?: string[];
  /** The accessible name. */
  title?: string;
  /** What the values are in, heading their column: "Hectares". */
  unit?: string;
}

/**
 * O3 Rank bands. Series ranked by value in each period, set like a staff:
 * each holds its rank on a rule for the period, then
 * switches rows in the gap before the next. Each track is an engraved band
 * as thick as its value: fine hatch, and the last period's leader
 * crosshatched in ink, thickening as it climbs.
 */
export const FeatureRank = (props: FeatureRankProps) => {
  const { data } = props;
  const [hover, setHover] = useState<Hover | null>(null);
  const tex = useTextureIds("feature-rank");

  const periods =
    props.periods ??
    Array.from({ length: data[0]?.weekly.length ?? 0 }, (_, q) => `${q + 1}`);

  const format = props.format ?? fmtNumber;
  const words: Words = { format, periods, unit: props.unit };
  const byQuarter = periods.map((_, q) => ranks(data.map((d) => d.weekly[q])));
  const rankOf = data.map((_, f) => byQuarter.map((r) => r[f]));
  const hero = rankOf.findIndex((r) => r.at(-1) === 0);
  const height = TOP + (data.length - 1) * ROW + 20;
  // The hero draws last, over the tracks it crosses.
  const order = [...[...data.keys()].filter((f) => f !== hero), hero];

  const label =
    props.title ??
    `${data.length} series ranked by value, ${periods[0]} to ${periods.at(-1) ?? ""}: ${data[hero].feature} leads with ${format(data[hero].weekly.at(-1) ?? 0)}`;

  return (
    <Plot>
      {(width) => {
        const lay = layoutOf(data, width, words);
        const col = (lay.x1 - lay.x0) / periods.length;

        const onMove = (e: PointerEvent<SVGSVGElement>) => {
          const box = e.currentTarget.getBoundingClientRect();

          const q = clamp(
            Math.floor((e.clientX - box.left - lay.x0) / col),
            0,
            periods.length - 1
          );

          const r = clamp(
            Math.round((e.clientY - box.top - TOP) / ROW),
            0,
            data.length - 1
          );

          setHover({ f: byQuarter[q].indexOf(r), q });
        };

        return (
          <>
            <ChartSvg
              className="touch-pan-y"
              height={height}
              label={label}
              leave={() => {
                setHover(null);
              }}
              onPointerMove={onMove}
              width={width}
            >
              <defs>
                <Hatch id={tex("band")} tone="fill-l3" />
                <CrossHatch id={tex("hero")} tone="fill-hero" />
              </defs>
              <Staff count={data.length} lay={lay} periods={periods} />
              {props.unit === undefined ? null : (
                <Label anchor="end" voice="axis" x={width} y={14}>
                  {props.unit}
                </Label>
              )}
              {order.map((f) => (
                <Track
                  datum={data[f]}
                  dim={hover !== null && hover.f !== f}
                  format={format}
                  hero={f === hero}
                  i={f}
                  key={data[f].feature}
                  lay={lay}
                  rank={rankOf[f]}
                  tex={tex}
                  width={width}
                />
              ))}
            </ChartSvg>
            {hover === null ? null : (
              <Tooltip
                x={lay.cx(hover.q)}
                y={lay.y(rankOf[hover.f][hover.q]) - 6}
              >
                <b>{data[hover.f].feature}</b>
                <span className="block">
                  {`${periods[hover.q]} · ${fmtRank(rankOf[hover.f][hover.q])}`}
                </span>
                <span className="block">
                  {props.unit === undefined
                    ? format(data[hover.f].weekly[hover.q])
                    : `${format(data[hover.f].weekly[hover.q])} ${props.unit.toLowerCase()}`}
                </span>
              </Tooltip>
            )}
          </>
        );
      }}
    </Plot>
  );
};
