import { scaleLinear, scaleUtc } from "d3-scale";
import type { ScaleLinear } from "d3-scale";
import {
  area,
  curveCatmullRom,
  line,
  stack,
  stackOffsetWiggle,
  stackOrderNone,
} from "d3-shape";
import { utcFormat } from "d3-time-format";
import { useMemo } from "react";

import { fmtDay, fmtInt, monthTickLabels } from "../../lib/format";
import type { NoteProps } from "../../schema/options";
import { crisp } from "../axes";
import { Plot } from "../core";
import { useSvgId } from "../hooks";
import { MARK_WEIGHT, TICK } from "../marks";
import { PlotNote } from "../plot-note";
import { Pointer } from "../pointer";
import { HRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { CrossHatch, Hatch, PlateLabel, Rules, Stipple } from "../texture";
import { paint, TEXTURE_PITCH, useTextureIds } from "../texture-ids";
import { sansWidth, stagger, sum } from "../util";
import type { StreamData } from "./stream-ribbon.data";
import { inkWidth, maxIndex } from "./util-b";

interface StreamRibbonProps extends NoteProps {
  data: StreamData;
  format?: (v: number) => string;
  height?: number;
  /** Each date stands for a whole year (dated 1 January): ticks, tooltips and the description say years, not periods. */
  yearly?: boolean;
}

/** One band's lower and upper edge at one date, in data units. */
interface Edge {
  y0: number;
  y1: number;
}

interface River {
  hi: number;
  layers: Edge[][];
  lo: number;
  names: string[];
  /** Ladder fill step per series: today's leader is darkest. */
  steps: number[];
  totals: number[];
}

interface Layout {
  /** The svg height: the given height, less the slack above a width-bound river. */
  height: number;
  narrow: boolean;
  plotW: number;
  px0: number;
  xs: number[];
  y: ScaleLinear<number, number>;
}

interface Trend {
  mean: number;
  mid: number;
  slope: number;
}

/** Engravings for the bands in rank order: the leader is crosshatched in ink. */
const TEXTURES = ["cross", "hatch", "stipple", "rules"] as const;

/** Ladder steps by series count (index = count − 1), darkest first. */
const LADDERS = [[0], [0, 4], [0, 3, 5], [0, 2, 4, 5], [0, 2, 3, 4, 5]];
const curve = curveCatmullRom.alpha(0.5);

/** Least-squares slope and mean of a series against its index. */
const trend = (values: number[]): Trend => {
  const mid = (values.length - 1) / 2;
  const mean = sum(values) / Math.max(1, values.length);
  let num = 0;
  let den = 0;

  for (const [i, v] of values.entries()) {
    num += (i - mid) * (v - mean);
    den += (i - mid) ** 2;
  }

  return { mean, mid, slope: den === 0 ? 0 : num / den };
};

const buildRiver = (data: StreamData): River => {
  const rows = data.dates.map((_, i) =>
    data.series.map((s) => s.values[i] ?? 0)
  );

  const stacked = stack<number[], number>()
    .keys(data.series.map((_, k) => k))
    .value((row, k) => row[k] ?? 0)
    .order(stackOrderNone)
    .offset(stackOffsetWiggle)(rows);

  // Wiggle keeps slopes small but lets the river drift as one series grows;
  // removing the straight-line drift of its midline keeps it level.
  const bottom = stacked[0] ?? [];
  const top = stacked.at(-1) ?? [];
  const mids = bottom.map((p, i) => (p[0] + (top[i]?.[1] ?? p[1])) / 2);
  const { mean, mid, slope } = trend(mids);

  const layers = stacked.map((layer) =>
    layer.map((p, i) => ({
      y0: p[0] - mean - slope * (i - mid),
      y1: p[1] - mean - slope * (i - mid),
    }))
  );

  const ladder = LADDERS[Math.min(5, data.series.length) - 1] ?? [
    0, 2, 3, 4, 5,
  ];

  const ranked = data.series
    .map((s, k) => ({ k, v: s.values.at(-1) ?? 0 }))
    .toSorted((a, b) => b.v - a.v);

  const steps = data.series.map(
    (_, k) =>
      ladder[
        Math.min(
          ranked.findIndex((r) => r.k === k),
          ladder.length - 1
        )
      ] ?? 0
  );

  return {
    hi: Math.max(...(layers.at(-1) ?? []).map((p) => p.y1)),
    layers,
    lo: Math.min(...(layers[0] ?? []).map((p) => p.y0)),
    names: data.series.map((s) => s.name),
    steps,
    totals: rows.map((r) => sum(r)),
  };
};

/** Margin kept between the ink and the svg edge. */
const EDGE = 2;

/** Thickness a band needs to carry its name inside it, px. */
const NAME_ROOM = 18;

/** Rank of each series' tone, 0 = today's leader. */
const toneRanks = (steps: number[]) => {
  const order = [...new Set(steps)].toSorted((a, b) => a - b);

  return steps.map((step) => order.indexOf(step));
};

/** Each series' name, where its band is thickest inside the plot. */
const placeNames = (data: StreamData, layout: Layout, river: River) =>
  river.layers.map((layer, k) => {
    const name = data.series[k]?.name ?? "";
    const half = (sansWidth(name, 12) + 16) / 2;

    const thickness = layer.map((p, i) => {
      const x = layout.xs[i] ?? 0;

      const inside =
        x - half >= layout.px0 + 6 && x + half <= layout.px0 + layout.plotW - 6;

      return inside ? layout.y(p.y0) - layout.y(p.y1) : 0;
    });

    const best = maxIndex(thickness);
    const edge = layer[best] ?? { y0: 0, y1: 0 };
    const end = layer.at(-1) ?? { y0: 0, y1: 0 };

    return {
      endY: (layout.y(end.y0) + layout.y(end.y1)) / 2,
      fits: (thickness[best] ?? 0) >= NAME_ROOM,
      hero: (toneRanks(river.steps)[k] ?? 0) === 0,
      name,
      x: layout.xs[best] ?? 0,
      y: (layout.y(edge.y0) + layout.y(edge.y1)) / 2,
    };
  });

const buildLayout = (
  width: number,
  height: number,
  data: StreamData,
  river: River,
  hasNote: boolean,
  format: (v: number) => string
): Layout => {
  const narrow = width < 560;

  // The axis rule reaches 10px past the river on each side; the latest total,
  // and the name of any band too thin to hold it, sit 10px past its mouth.
  const endW = (names: string[]) =>
    Math.max(
      inkWidth(format(river.totals.at(-1) ?? 0)),
      inkWidth("Total"),
      ...names.map((name) => sansWidth(name, 11))
    );

  const frame = (names: string[]) => {
    const left = EDGE + 10;
    const right = EDGE + 10 + Math.ceil(endW(names));
    const top = 18;
    const plotW = Math.min(width - left - right, 1180);
    const px0 = left + (width - left - right - plotW) / 2;
    const first = data.dates[0] ?? new Date(0);
    const last = data.dates.at(-1) ?? first;

    const x = scaleUtc()
      .domain([first, last])
      .range([px0, px0 + plotW]);

    const tall = height - (hasNote ? 84 : 42) - 18;

    // The river fills the height, but its widest point never passes about
    // three fifths of the plot width, so it stays a river rather than a slab.
    const k = Math.min(
      (tall - top) / (river.hi - river.lo),
      (plotW * 0.6) / Math.max(...river.totals)
    );

    const half = ((river.hi - river.lo) * k) / 2;
    // Height a width-bound river can't use is given back, not left empty.
    const trim = Math.max(0, Math.floor(tall - top - 12 - half * 2));
    const riverBottom = tall - trim;
    const midY = Math.max((riverBottom + top) / 2, riverBottom - 12 - half);

    return {
      height: height - trim,
      narrow,
      plotW,
      px0,
      xs: data.dates.map((d) => x(d)),
      y: scaleLinear()
        .domain([river.lo, river.hi])
        .range([midY + half, midY - half]),
    };
  };

  const thin = placeNames(data, frame([]), river).filter((l) => !l.fits);

  return frame(thin.map((l) => l.name));
};

const Bands = (props: {
  clip: string;
  /** Pattern ids for the bands, by rank. */
  textures: (name: (typeof TEXTURES)[number]) => string;
  layout: Layout;
  river: River;
}) => {
  const { layout, river } = props;
  const xAt = (_: Edge, i: number): number => layout.xs[i] ?? 0;

  const band = area<Edge>()
    .x(xAt)
    .y0((p) => layout.y(p.y0))
    .y1((p) => layout.y(p.y1))
    .curve(curve);

  const topEdge = line<Edge>()
    .x(xAt)
    .y((p) => layout.y(p.y1))
    .curve(curve);

  const ranks = toneRanks(river.steps);
  const heroLayer = river.layers[ranks.indexOf(0)];

  return (
    <g clipPath={`url(#${props.clip})`}>
      {river.layers.map((layer, k) => {
        const kind = TEXTURES[Math.min(ranks[k] ?? 0, TEXTURES.length - 1)];

        return (
          <path
            className="stroke-l5"
            d={band(layer) ?? ""}
            fill={paint(props.textures(kind ?? "rules"))}
            key={river.names[k]}
            strokeWidth={1}
          />
        );
      })}
      {heroLayer === undefined ? null : (
        <path
          className="cap-round stroke-ink fill-none"
          d={topEdge(heroLayer) ?? ""}
          strokeWidth={MARK_WEIGHT}
        />
      )}
    </g>
  );
};

/** The y of the total's two lines, from the river's mouth. */
const mouthOf = (layout: Layout, river: River) => {
  const last = river.totals.length - 1;
  const top = layout.y(river.layers.at(-1)?.[last]?.y1 ?? 0);
  const bottom = layout.y(river.layers[0]?.[last]?.y0 ?? 0);

  return (top + bottom) / 2;
};

/** Where a thin band's end name sits: level with it, clear of the total. */
const endNameY = (bandY: number, mouth: number) => {
  const above = bandY < mouth;
  const clear = above ? mouth - 20 : mouth + 30;

  return Math.max(10, above ? Math.min(bandY, clear) : Math.max(bandY, clear));
};

/**
 * Each series named on its band; a band too thin to hold its name is named at
 * the mouth, on a short leader.
 */
const Labels = (props: { data: StreamData; layout: Layout; river: River }) => {
  const { layout, river } = props;
  const x = layout.px0 + layout.plotW;
  const mouth = mouthOf(layout, river);

  return (
    <g className="fade pointer-events-none" style={stagger(8)}>
      {placeNames(props.data, layout, river).map((l) =>
        l.fits ? (
          <PlateLabel
            className="t-label"
            hero={l.hero}
            key={l.name}
            text={l.name}
            x={l.x}
            y={l.y}
          />
        ) : (
          <g key={l.name}>
            <line
              className="rule shape-smooth"
              x1={x}
              x2={x + 8}
              y1={l.endY}
              y2={endNameY(l.endY, mouth)}
            />
            <Label middle voice="axis" x={x + 10} y={endNameY(l.endY, mouth)}>
              {l.name}
            </Label>
          </g>
        )
      )}
    </g>
  );
};

/** The latest total, set at the river's mouth. */
const Total = (props: {
  format: (v: number) => string;
  layout: Layout;
  river: River;
}) => {
  const { format, layout, river } = props;
  const x = layout.px0 + layout.plotW;
  const mid = mouthOf(layout, river);

  return (
    <g className="fade" style={stagger(9)}>
      <Label voice="value" x={x + 10} y={mid - 2}>
        {format(river.totals.at(-1) ?? 0)}
      </Label>
      <Label voice="axis" x={x + 10} y={mid + 12}>
        Total
      </Label>
    </g>
  );
};

const yearOnly = utcFormat("%Y");

/** Ticks spaced at least this far apart, in px, so no two labels meet. */
const TICK_GAP = 80;

/**
 * A tick at the first period of every third month (sixth when narrow), the
 * year on the first and where it changes; or, for yearly data, a year tick
 * every so often. A tick that would crowd the last one kept is left out.
 */
const TimeAxis = (props: {
  data: StreamData;
  layout: Layout;
  y: number;
  yearly: boolean;
}) => {
  const { layout, data, yearly } = props;
  const every = layout.narrow ? 6 : 3;

  const all = data.dates.flatMap((d, i) => {
    const prev = data.dates[i - 1];

    const newMonth =
      prev === undefined || prev.getUTCMonth() !== d.getUTCMonth();

    return yearly || (newMonth && d.getUTCMonth() % every === 0)
      ? [{ date: d, x: layout.xs[i] ?? 0 }]
      : [];
  });

  const ticks: typeof all = [];

  for (const tick of all) {
    const kept = ticks.at(-1);

    if (kept === undefined || tick.x - kept.x >= TICK_GAP) {
      ticks.push(tick);
    }
  }

  const labels = yearly
    ? ticks.map((t) => yearOnly(t.date))
    : monthTickLabels(ticks.map((t) => t.date));

  return (
    <g>
      <HRule
        x0={Math.round(layout.px0 - 10)}
        x1={Math.round(layout.px0 + layout.plotW + 10)}
        y={props.y}
      />
      {ticks.map((t) => (
        <line
          className="hairline"
          key={t.date.getTime()}
          x1={crisp(t.x)}
          x2={crisp(t.x)}
          y1={Math.round(props.y) - TICK.md}
          y2={Math.round(props.y)}
        />
      ))}
      {ticks.map((t, k) => (
        <Label
          anchor={k === 0 ? "start" : "middle"}
          key={t.date.getTime()}
          voice="axis"
          x={k === 0 ? t.x - 2 : t.x}
          y={props.y + 20}
        >
          {labels[k]}
        </Label>
      ))}
    </g>
  );
};

/** Tip swatches by tone rank, the leader first. */
const SWATCHES = ["bg-hero", "bg-l3", "bg-l2", "bg-l4"];

/**
 * One stop a date: the leader first, then the other series from the top of
 * the stream down, then the total.
 */
const stopsOf = (
  data: StreamData,
  layout: Layout,
  river: River,
  format: (v: number) => string,
  yearly: boolean
) => {
  const ranks = toneRanks(river.steps);

  const order = data.series
    .map((_, k) => k)
    .toReversed()
    .toSorted((a, b) => Number(ranks[a] !== 0) - Number(ranks[b] !== 0));

  return data.dates.map((date, i) => ({
    bare: true,
    key: i,
    lead: yearly ? yearOnly(date) : `Period from ${fmtDay(date)}`,
    rows: [
      ...order.map((k) => ({
        name: data.series[k].name,
        swatch: SWATCHES[Math.min(ranks[k] ?? 0, SWATCHES.length - 1)],
        value: format(data.series[k].values[i] ?? 0),
      })),
      { name: "Total", value: format(river.totals[i] ?? 0) },
    ],
    x: layout.xs[i] ?? 0,
    y: layout.y(river.layers.at(-1)?.[i]?.y1 ?? 0),
  }));
};

/**
 * F16 Streamgraph. Composition over continuous time as a wiggle-centred
 * stream: band width = each series, the river's width = the total. Every
 * band is engraved on paper inside a 1px rule; today's leader is crosshatched
 * in ink under a 2px ink top edge. Sized
 * for a half cell, the river fills the height; the latest total sits at its
 * mouth.
 */
export const StreamRibbon = (props: StreamRibbonProps) => {
  const { data } = props;
  const height = props.height ?? 440;
  const format = props.format ?? fmtInt;
  const clip = useSvgId("stream");
  const textures = useTextureIds("stream");
  const river = useMemo(() => buildRiver(data), [data]);
  const yearly = props.yearly === true;
  const label = `Stream of ${data.series.map((s) => s.name).join(", ")} over ${data.dates.length} ${yearly ? "years" : "periods"}; latest total ${format(river.totals.at(-1) ?? 0)}`;

  return (
    <Plot>
      {(width) => {
        const hasNote = props.unitNote !== undefined;
        const layout = buildLayout(width, height, data, river, hasNote, format);
        const axisY = layout.height - (hasNote ? 84 : 42) + 10;

        return (
          <Pointer
            axis="x"
            crosshair={{ bottom: axisY, top: 8 }}
            height={layout.height}
            reach={layout.plotW}
            stops={stopsOf(data, layout, river, format, yearly)}
            width={width}
          >
            {(pointer) => (
              <ChartSvg
                height={layout.height}
                label={label}
                width={width}
                {...pointer.svg}
              >
                <defs>
                  <clipPath id={clip}>
                    <rect
                      className="sweep"
                      height={layout.height}
                      width={layout.plotW + 8}
                      x={layout.px0 - 4}
                      y={0}
                    />
                  </clipPath>
                </defs>
                <defs>
                  <CrossHatch id={textures("cross")} tone="fill-hero" />
                  <Hatch id={textures("hatch")} tone="fill-l3" />
                  <Stipple
                    id={textures("stipple")}
                    pitch={TEXTURE_PITCH.dense}
                    tone="fill-l2"
                  />
                  <Rules id={textures("rules")} tone="fill-l4" />
                </defs>
                <Bands
                  clip={clip}
                  layout={layout}
                  river={river}
                  textures={textures}
                />
                <Labels data={data} layout={layout} river={river} />
                <Total format={format} layout={layout} river={river} />
                <TimeAxis
                  data={data}
                  layout={layout}
                  yearly={yearly}
                  y={axisY}
                />
                <PlotNote
                  text={props.unitNote}
                  width={width - 16}
                  x={layout.px0 + layout.plotW / 2}
                  y={layout.height - 6}
                />
                {pointer.marks}
              </ChartSvg>
            )}
          </Pointer>
        );
      }}
    </Plot>
  );
};
