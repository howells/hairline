import { scaleBand, scaleLinear } from "d3-scale";
import type { ScaleBand, ScaleLinear } from "d3-scale";

import { fmtNumber } from "../../lib/format";
import type { NoteProps } from "../../schema/options";
import { crisp } from "../axes";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { DimGroup, HitRect } from "../hover";
import { Ring } from "../markers";
import { MARK_WEIGHT } from "../marks";
import { FootNote } from "../plot-note";
import { HRule, VRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { Hatch } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { stagger } from "../util";
import type { BoxDatum } from "./tick-box.data";
import { inkWidth } from "./util-b";

interface TickBoxProps extends NoteProps {
  data: BoxDatum[];
  /** "low" (default) puts the lowest median in ink; "high" the highest. */
  darkest?: "high" | "low";
  format?: (v: number) => string;
  height?: number;
  /** Axis ticks; defaults to five even steps. */
  ticks?: number[];
}

interface Layout {
  boxW: number;
  cap: number;
  floor: number;
  narrow: boolean;
  plotW: number;
  px0: number;
  ticks: number[];
  top: number;
  x: ScaleBand<string>;
  y: ScaleLinear<number, number>;
}

/** Margin kept between the ink and the svg edge. */
const EDGE = 2;

const buildLayout = (
  width: number,
  height: number,
  data: BoxDatum[],
  hasNote: boolean,
  format: (v: number) => string,
  customTicks: number[] | undefined
): Layout => {
  const top = 14;
  const hi = Math.max(...data.flatMap((d) => [d.max, ...(d.outliers ?? [])]));
  const scale = scaleLinear().domain([0, hi]).nice(4);
  const ticks = customTicks ?? scale.ticks(4);

  // The tick values end 16px left of the plot.
  const tickW =
    16 + Math.max(0, ...ticks.map((t) => Math.ceil(inkWidth(format(t)))));

  const bandsFor = (plotW: number) =>
    scaleBand()
      .domain(data.map((d) => d.label))
      .range([0, plotW])
      .paddingInner(0.3)
      .paddingOuter(0.25);

  // How far the ink reaches past the plot's left and right edges: the tick
  // values, the end labels, and (when there's room beside each box) the median.
  const reach = (plotW: number) => {
    const band = bandsFor(plotW);
    const boxW = Math.min(50, band.bandwidth() * 0.55);
    const wide = plotW / data.length >= 110;
    let l = tickW;
    let r = 0;

    for (const d of data) {
      const cx = (band(d.label) ?? 0) + band.bandwidth() / 2;
      const half = Math.ceil(inkWidth(d.label)) / 2;
      l = Math.max(l, half - cx);
      r = Math.max(
        r,
        cx + half - plotW,
        wide ? cx + boxW / 2 + 10 + inkWidth(format(d.median)) - plotW : 0
      );
    }

    return { l, r };
  };

  const cap = data.length * 160;
  let plotW = Math.min(width - EDGE * 2 - tickW, cap);

  for (let k = 0; k < 3; k += 1) {
    const { l, r } = reach(plotW);
    plotW = Math.min(width - EDGE * 2 - l - r, cap);
  }

  const { l, r } = reach(plotW);
  // Narrow: no room beside each box, so the median moves under its label.
  const narrow = plotW / data.length < 110;
  const bottom = (hasNote ? 70 : 34) + (narrow ? 16 : 0);
  const y = scale.copy().range([height - bottom, top]);
  const px0 = (width - l - plotW - r) / 2 + l;
  const x = bandsFor(plotW).range([px0, px0 + plotW]);
  const boxW = Math.min(50, x.bandwidth() * 0.55);

  return {
    boxW,
    cap: Math.min(14, boxW * 0.45),
    floor: y.range()[0] ?? height,
    narrow,
    plotW,
    px0,
    ticks,
    top,
    x,
    y,
  };
};

const Grid = (props: {
  format: (v: number) => string;
  layout: Layout;
  ticks: number[];
}) => {
  const { layout } = props;

  return (
    <g>
      {props.ticks.map((t) => (
        <g key={t}>
          <HRule
            kind={t === 0 ? "hairline" : "grid"}
            x0={Math.round(layout.px0 - 8)}
            x1={Math.round(layout.px0 + layout.plotW)}
            y={layout.y(t)}
          />
          <Label
            anchor="end"
            middle
            voice="axis"
            x={layout.px0 - 16}
            y={layout.y(t)}
          >
            {props.format(t)}
          </Label>
        </g>
      ))}
    </g>
  );
};

/** Whisker lines and their cap ticks. */
const Whiskers = (props: {
  cx: number;
  datum: BoxDatum;
  index: number;
  layout: Layout;
}) => {
  const { cx, datum, layout } = props;
  const { cap, y } = layout;
  const capL = Math.round(cx - cap);
  const capR = Math.round(cx + cap) + 1;

  return (
    <g
      className="fade stroke-l3 shape-crisp"
      strokeWidth={1}
      style={stagger(props.index + 2, "series")}
    >
      <VRule kind="plain" x={cx} y0={crisp(y(datum.max))} y1={y(datum.q3)} />
      <VRule kind="plain" x={cx} y0={y(datum.q1)} y1={crisp(y(datum.min))} />
      <HRule kind="plain" x0={capL} x1={capR} y={y(datum.max)} />
      <HRule kind="plain" x0={capL} x1={capR} y={y(datum.min)} />
    </g>
  );
};

interface GroupProps {
  datum: BoxDatum;
  hero: boolean;
  /** Pattern id of the hatch in every box but the hero. */
  hatch: string;
  dim: boolean;
  format: (v: number) => string;
  index: number;
  layout: Layout;
  onHover: (x: number, y: number) => void;
}

const Group = (props: GroupProps) => {
  const { datum, layout, index } = props;
  const { boxW, y } = layout;
  const bw = layout.x.bandwidth();
  const cx = (layout.x(datum.label) ?? 0) + bw / 2;
  const yq3 = Math.round(y(datum.q3));
  const boxH = Math.max(2, Math.round(y(datum.q1)) - yq3);
  const boxX = Math.round(cx - boxW / 2);
  const boxR = Math.round(boxW);
  const rx = Math.min(boxH, boxR) < 24 ? 1.5 : 3.5;

  return (
    <DimGroup
      dim={props.dim}
      onPointerEnter={() => {
        // Above the whisker and any outlier, clear of the boxes either side.
        props.onHover(
          cx,
          y(Math.max(datum.max, ...(datum.outliers ?? []))) - 2
        );
      }}
    >
      <HitRect
        height={layout.floor - layout.top + 24}
        width={bw}
        x={cx - bw / 2}
        y={layout.top}
      />
      <Whiskers cx={cx} datum={datum} index={index} layout={layout} />
      {props.hero ? (
        // The hero is paper in a 2px ink outline, on whole pixels.
        <rect
          className="grow-y fill-paper stroke-hero"
          height={boxH}
          rx={rx}
          strokeWidth={MARK_WEIGHT}
          style={stagger(index, "series")}
          width={boxR}
          x={boxX}
          y={yq3}
        />
      ) : (
        <rect
          className="grow-y shape-crisp stroke-l5"
          fill={paint(props.hatch)}
          height={boxH - 1}
          rx={rx}
          strokeWidth={1}
          style={stagger(index, "series")}
          width={boxR - 1}
          x={boxX + 0.5}
          y={yq3 + 0.5}
        />
      )}
      <rect
        className={`grow-x ${props.hero ? "fill-hero" : "fill-l2"}`}
        height={MARK_WEIGHT}
        style={stagger(index + 3, "series")}
        width={Math.max(MARK_WEIGHT, boxR - 12)}
        x={boxX + 6}
        y={Math.round(y(datum.median)) - MARK_WEIGHT / 2}
      />
      {(datum.outliers ?? []).map((o, j) => (
        <Ring
          className="pop stroke-l3"
          cx={crisp(cx)}
          cy={y(o)}
          key={o}
          size="sm"
          style={stagger(index * 3 + j + 6, "mark")}
        />
      ))}
      <Label
        anchor={layout.narrow ? "middle" : "start"}
        middle
        order={index + 3}
        tier="series"
        voice="value"
        x={layout.narrow ? cx : cx + boxW / 2 + 10}
        y={layout.narrow ? layout.floor + 38 : y(datum.median)}
      >
        {props.format(datum.median)}
      </Label>
      <Label anchor="middle" muted voice="label" x={cx} y={layout.floor + 22}>
        {datum.label}
      </Label>
    </DimGroup>
  );
};

/** A box in words, one fact a line: median, middle half, outliers. */
const tipLines = (d: BoxDatum, format: (v: number) => string) => {
  const n = d.outliers?.length ?? 0;

  return [
    `median ${format(d.median)}`,
    `middle half ${format(d.q1)}–${format(d.q3)}`,
    ...(n > 0 ? [`${n} outlier${n > 1 ? "s" : ""}`] : []),
  ];
};

const describe = (d: BoxDatum, format: (v: number) => string) =>
  tipLines(d, format).join(" · ");

/**
 * F15 Box plot. The box is the middle half, diagonal hatch on paper inside a
 * 1px rule; a 2px rung marks the median, whiskers and caps are
 * hairlines, outliers are hollow. The lowest median (or highest, with
 * `darkest`) is paper in a 2px ink outline, its median an ink rung.
 */
export const TickBox = (props: TickBoxProps) => {
  const { data } = props;
  const height = props.height ?? 400;
  const format = props.format ?? fmtNumber;
  const hover = useHover<number>();
  const textures = useTextureIds("box");

  const [hero] = data.toSorted((a, b) =>
    props.darkest === "high" ? b.median - a.median : a.median - b.median
  );

  const label = data
    .map((d) => `${d.label}: ${describe(d, format)}`)
    .join("; ");

  return (
    <Plot
      overlay={
        hover.at === null ? null : (
          <Tooltip x={hover.at.x} y={hover.at.y}>
            <b>{data[hover.at.key].label}</b>
            {tipLines(data[hover.at.key], format).map((line) => (
              <span className="block" key={line}>
                {line}
              </span>
            ))}
          </Tooltip>
        )
      }
    >
      {(width) => {
        const layout = buildLayout(
          width,
          height,
          data,
          props.unitNote !== undefined,
          format,
          props.ticks
        );

        return (
          <ChartSvg
            height={height}
            label={label}
            leave={hover.clear}
            width={width}
          >
            <defs>
              <Hatch id={textures("hatch")} tone="fill-l4" />
            </defs>
            <Grid format={format} layout={layout} ticks={layout.ticks} />
            {data.map((d, i) => (
              <Group
                datum={d}
                dim={hover.dim(i)}
                hero={d === hero}
                hatch={textures("hatch")}
                format={format}
                index={i}
                key={d.label}
                layout={layout}
                onHover={hover.showAt(i)}
              />
            ))}
            <FootNote height={height} text={props.unitNote} width={width} />
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
