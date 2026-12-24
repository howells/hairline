import { scaleLinear } from "d3-scale";
import type { ScaleLinear } from "d3-scale";

import { fmtNumber } from "../../lib/format";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { DimGroup, HitRect, TipText } from "../hover";
import { MARK_WEIGHT } from "../marks";
import { Stem, VRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { DotScreen, KeySwatch } from "../texture";
import {
  HALFTONE_R,
  paint,
  TEXTURE_PITCH,
  useTextureIds,
} from "../texture-ids";
import { sansWidth, stagger } from "../util";
import { Key } from "./key";
import type { ChannelTimes } from "./response-time.data";

const TOP = 30;

/** One party per row: a 44px-plus touch row. */
const ROW = 80;
const GAP = 16;
const DECILE = 14;
const MEDIAN_H = 18;

/** The percentiles kept: the 5–95 span, and every tenth between. */
const LEVELS = [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95];
const MEDIAN = 5;

/** The halftone: the shared ladder's dot sizes, largest where constituencies crowd. */
const DOT_R = HALFTONE_R;

/**
 * The band, centred on its row: 21px inside the outline, a whole number of
 * screen tiles and one, so the dots sit as far from the bottom as the top.
 */
const BAND_UP = 11;
const BAND_H = 23;

/** Narrower than this, a comb keeps every other tenth, and fewer axis ticks. */
const NARROW = 480;

interface Frame {
  rowY: (k: number) => number;
  x: ScaleLinear<number, number>;
  x1: number;
}

/** Share of constituencies per pixel in each step between kept percentiles. */
const densities = (q: number[], x: (v: number) => number) =>
  q
    .slice(0, -1)
    .map(
      (v, i) => (LEVELS[i + 1] - LEVELS[i]) / Math.max(1, x(q[i + 1]) - x(v))
    );

/** Which dot size a density gets, against the chart's densest step. */
const levelOf = (d: number, max: number) =>
  Math.min(DOT_R.length - 1, Math.floor((d / max) * DOT_R.length));

interface RowProps {
  datum: ChannelTimes;
  /** Halftone pattern ids, and the densest step in the chart. */
  dense: { max: number; tex: (name: string) => string };
  dim: boolean;
  format: (v: number) => string;
  frame: Frame;
  hero: boolean;
  k: number;
  onEnter: () => void;
  width: number;
}

/**
 * One party: name, a halftone band from the 5th to the 95th percentile
 * whose dots grow where constituencies crowd, a tick at every tenth percentile,
 * and the median.
 */
const ChannelRow = ({
  datum,
  dense,
  dim,
  format,
  frame,
  hero,
  k,
  onEnter,
  width,
}: RowProps) => {
  const y = frame.rowY(k);
  const median = datum.q[MEDIAN];
  // Narrow: the fifths only, so a crowded comb stays countable.
  const every = width < NARROW ? 2 : 1;

  const deciles = datum.q
    .slice(1, -1)
    .filter((_, j) => j + 1 !== MEDIAN && (j + 1) % every === 0);

  // The band's outer top-left pixel, and where its screen stops: on a whole
  // tile, a pixel or more clear of the right outline, so no dot is cut.
  const bx = Math.round(frame.x(datum.q[0]));
  const by = Math.round(y) - BAND_UP;
  const bandW = Math.round(frame.x(datum.q.at(-1) ?? 1)) - bx;

  const screenEnd =
    Math.floor((bandW - 3) / TEXTURE_PITCH.screen) * TEXTURE_PITCH.screen;

  return (
    // Hover drops back the other marks only: every name and median stays read.
    <g onPointerEnter={onEnter}>
      <HitRect height={ROW} width={width} x={0} y={y - ROW / 2} />
      <Label middle muted={!hero} voice="label" x={0} y={y}>
        {datum.channel}
      </Label>
      <DimGroup dim={dim}>
        <g className="grow-x" style={stagger(k, "series")}>
          {/* The screen is pinned to the band's inside edge, not the svg. */}
          <g transform={`translate(${bx + 1} ${by + 1})`}>
            <rect
              className="fill-paper stroke-l5 shape-crisp"
              height={BAND_H - 1}
              strokeWidth={1}
              width={Math.max(1, bandW - 1)}
              x={-0.5}
              y={-0.5}
            />
            {densities(datum.q, frame.x).map((d, i) => {
              const a = Math.max(0, Math.round(frame.x(datum.q[i])) - bx - 1);

              const b = Math.min(
                screenEnd,
                Math.round(frame.x(datum.q[i + 1])) - bx - 1
              );

              return (
                <rect
                  fill={paint(dense.tex(String(levelOf(d, dense.max))))}
                  height={BAND_H - 2}
                  key={`${datum.channel}-${LEVELS[i]}`}
                  width={Math.max(0, b - a)}
                  x={a}
                  y={0}
                />
              );
            })}
          </g>
        </g>
        {deciles.map((v, j) => (
          <Stem
            className="pop stroke-l2"
            key={`${datum.channel}-${v}`}
            style={stagger(k * 10 + j, "fine")}
            x={frame.x(v)}
            y0={Math.round(y) - DECILE}
            y1={Math.round(y) + DECILE + 1}
          />
        ))}
        <Stem
          className={`pop ${hero ? "stroke-ink" : "stroke-l1"}`}
          hero
          style={stagger(k * 10 + 9, "fine")}
          x={frame.x(median)}
          y0={Math.round(y) - MEDIAN_H}
          y1={Math.round(y) + MEDIAN_H + 1}
        />
      </DimGroup>
      <Label
        anchor="end"
        middle
        muted={!hero}
        order={k + 4}
        voice="value"
        x={width}
        y={y}
      >
        {format(median)}
      </Label>
    </g>
  );
};

const tickMark = (half: number, tone: string, weight: number) => (
  <Stem
    className={tone}
    hero={weight === MARK_WEIGHT}
    x={6}
    y0={-half}
    y1={half}
  />
);

/** The key: median and decile ticks, and a swatch of the halftone. */
const keyItems = (
  tex: (name: string) => string,
  noun: string,
  narrow: boolean
) => [
  { label: "Median", mark: tickMark(6, "stroke-l1", MARK_WEIGHT) },
  { label: narrow ? "Fifths" : "Deciles", mark: tickMark(4, "stroke-l2", 1) },
  {
    label: noun,
    mark: (
      <KeySwatch fill={paint(tex(String(DOT_R.length - 1)))} x={0} y={-6} />
    ),
  },
];

/** The halftone screens, one per dot size. */
const Screens = ({ tex }: { tex: (name: string) => string }) => (
  <defs>
    {DOT_R.map((r, i) => (
      <DotScreen
        id={tex(String(i))}
        key={r}
        pitch={TEXTURE_PITCH.screen}
        r={r}
        tone="fill-l4"
      />
    ))}
  </defs>
);

interface ResponseTimeProps {
  data: ChannelTimes[];
  /** The value scale's ends; zero to past the highest percentile by default. */
  domain?: [number, number];
  /** How a value prints; a grouped number by default. */
  format?: (v: number) => string;
  /** What the dots are, in the key: "Seats". */
  noun?: string;
  /** The accessible name. */
  title?: string;
}

/**
 * O4 Percentile combs. Each row's spread of values as a comb on one
 * scale: a tick at every tenth percentile over a halftone band
 * whose dots swell where values crowd. The highest median is in ink.
 */
export const ResponseTime = (props: ResponseTimeProps) => {
  const { data } = props;
  const hover = useHover<number>();
  const tex = useTextureIds("response-time");
  const medians = data.map((d) => d.q[MEDIAN]);
  const hero = medians.indexOf(Math.max(...medians));
  const floor = TOP + data.length * ROW;
  const height = floor + 26;
  const format = props.format ?? fmtNumber;

  const domain: [number, number] = props.domain ?? [
    0,
    scaleLinear()
      .domain([0, Math.max(1, ...data.flatMap((d) => d.q))])
      .nice()
      .domain()[1] ?? 1,
  ];

  const label =
    props.title ??
    `Spread of values by row, median: ${data.map((d) => `${d.channel} ${format(d.q[MEDIAN])}`).join(", ")}`;

  return (
    <Plot>
      {(width) => {
        const nameW = Math.max(...data.map((d) => sansWidth(d.channel, 12)));

        const valueW = Math.max(
          ...medians.map((m) => sansWidth(format(m), 12))
        );

        const x1 = width - valueW - GAP;

        const frame: Frame = {
          rowY: (k) => TOP + k * ROW + ROW / 2,
          x: scaleLinear()
            .domain(domain)
            .range([nameW + GAP, x1]),
          x1,
        };

        const narrow = width < NARROW;
        const ticks = frame.x.ticks(narrow ? 3 : 6);
        const max = Math.max(...data.flatMap((d) => densities(d.q, frame.x)));
        const tip = hover.key === null ? null : data[hover.key];

        return (
          <>
            <ChartSvg
              height={height}
              label={label}
              leave={hover.clear}
              width={width}
            >
              <Screens tex={tex} />
              <Key
                items={keyItems(tex, props.noun ?? "Values", narrow)}
                right={width}
                y={8}
              />
              {ticks.map((t) => (
                <g key={t}>
                  <VRule kind="grid" x={frame.x(t)} y0={TOP} y1={floor} />
                  <Label
                    anchor="middle"
                    voice="axis"
                    x={frame.x(t)}
                    y={floor + 18}
                  >
                    {format(t)}
                  </Label>
                </g>
              ))}
              {data.map((d, k) => (
                <ChannelRow
                  datum={d}
                  dense={{ max, tex }}
                  dim={hover.dim(k)}
                  format={format}
                  frame={frame}
                  hero={k === hero}
                  k={k}
                  key={d.channel}
                  onEnter={hover.enter(k)}
                  width={width}
                />
              ))}
            </ChartSvg>
            {tip === null || hover.key === null ? null : (
              <Tooltip
                x={frame.x(tip.q[MEDIAN])}
                y={frame.rowY(hover.key) - MEDIAN_H - 2}
              >
                <TipText
                  facts={[
                    `median ${format(tip.q[MEDIAN])}`,
                    `one in ten above ${format(tip.q[9])}`,
                  ]}
                  lead={tip.channel}
                />
                {narrow ? (
                  <span className="block">
                    {`deciles ${tip.q.slice(1, -1).map(format).join(", ")}`}
                  </span>
                ) : null}
              </Tooltip>
            )}
          </>
        );
      }}
    </Plot>
  );
};
