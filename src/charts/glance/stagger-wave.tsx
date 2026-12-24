import { scaleBand, scaleLinear } from "d3-scale";
import type { ScaleLinear } from "d3-scale";
import { utcFormat } from "d3-time-format";

import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { DimGroup, HitRect, TipText } from "../hover";
import { Bar } from "../markers";
import { FootNote } from "../plot-note";
import { HRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { Hatch } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { cx, noteSpace, stagger } from "../util";
import type { WaveDatum } from "./stagger-wave.data";
import { labelRoom, plain, textWidth } from "./util-a";

interface StaggerWaveProps extends NoteProps {
  data: WaveDatum[];
  height?: number;
  format?: (v: number) => string;
  /** Unit of the values, e.g. "°C". */
  unit?: string;
  /** The accessible name; the default reads the data. */
  title?: string;
  /** Index of the bar to draw in the hero colour. */
  highlight?: number;
}

interface WaveBarProps {
  bw: number;
  /** Where the bar stands: the zero line. */
  zero: number;
  /** Pattern id of the hatch fill; omit for quiet solid bars. */
  hatch?: string;
  hero: boolean;
  i: number;
  left: number;
  top: number;
}

/**
 * The extreme in solid ink; every other bar hatched inside a crisp outline.
 * A bar stands up from the zero line for a positive value, down for a
 * negative one.
 */
const WaveBar = (p: WaveBarProps) => {
  const up = p.top <= p.zero;
  const engraved = !p.hero && p.hatch !== undefined;
  const solid = p.hero ? "fill-hero" : "fill-l4";

  return (
    <Bar
      className={cx("grow-y", up ? null : "from-top", !engraved && solid)}
      dir={up ? "up" : "down"}
      fill={engraved ? paint(p.hatch ?? "") : undefined}
      h={up ? p.zero - p.top : p.top - p.zero}
      style={stagger(p.i, "fine")}
      w={p.bw}
      x={p.left}
      y={up ? p.top : p.zero}
    />
  );
};

/** Gridlines with their values: a hairline at zero, the grid above it. */
const YGrid = (p: {
  format: (v: number) => string;
  left: number;
  right: number;
  y: ScaleLinear<number, number>;
}) => (
  <g>
    {p.y.ticks(6).map((t) => (
      <g key={t}>
        <HRule
          kind={t === 0 ? "hairline" : "grid"}
          x0={p.left}
          x1={p.right}
          y={p.y(t)}
        />
        <Label anchor="end" dy="0.35em" voice="axis" x={p.left - 10} y={p.y(t)}>
          {p.format(t)}
        </Label>
      </g>
    ))}
  </g>
);

const dayMonth = utcFormat("%-d %b");
const dayOnly = utcFormat("%-d");
const weekday = utcFormat("%a %-d %b");

/**
 * Week ticks in the broadsheet style: the month is printed on the first tick
 * and wherever it changes ("2 Nov · 9 · 16 · 23 · 30 · 7 Dec · 14").
 */
const dayTickLabels = (dates: Date[]) =>
  dates.map((d, i) => {
    const prev = dates[i - 1];

    if (prev === undefined) {
      return `${dayMonth(d)} ${d.getUTCFullYear()}`;
    }

    return prev.getUTCMonth() === d.getUTCMonth() ? dayOnly(d) : dayMonth(d);
  });

/** A value with its unit, when there is one. */
const withUnit = (text: string, unit: string | undefined) =>
  unit === undefined ? text : `${text} ${unit}`;

/** Room for the value labels, flush left of the plot. */
const axisRoom = (ticks: number[], format: (v: number) => string) =>
  labelRoom(ticks.map(format), "t-axis") + 10;

/** Day labels under the bars; the first is set flush with its bar's left edge. */
const DayTicks = (props: {
  bw: number;
  labels: string[];
  ticks: { at: number; d: WaveDatum }[];
  y: number;
}) =>
  props.ticks.map((t, k) =>
    // The first label is dated and long: a near neighbour gives way to it.
    k > 0 &&
    t.at - 8 <
      (props.ticks[0]?.at ?? 0) +
        textWidth(props.labels[0] ?? "", "t-axis") +
        8 ? null : (
      <Label
        anchor={k === 0 ? "start" : "middle"}
        dx={k === 0 ? -props.bw / 2 : 0}
        key={t.d.date.toISOString()}
        voice="axis"
        x={t.at + props.bw / 2}
        y={props.y}
      >
        {props.labels[k]}
      </Label>
    )
  );

/**
 * G12 Thirty to sixty narrow bars, one a day, squared off with
 * a 2px corner, that enter as a wave, left to right. Bars stand on a zero
 * line: up for a positive value, down for a negative one. The peak (or the
 * highlight) is solid ink; every other bar is hatched inside a crisp 1px
 * outline. The card's Replay re-runs it.
 */
export const StaggerWave = (props: StaggerWaveProps) => {
  const { data } = props;
  const height = props.height ?? 340;
  const { unit } = props;
  const format = props.format ?? ((v: number) => withUnit(plain(v), unit));
  const axisFormat = (v: number) => withUnit(plain(v), unit);
  const hover = useHover<number>();
  const max = Math.max(...data.map((d) => d.value));
  const heroIndex = props.highlight ?? data.findIndex((d) => d.value === max);
  const tex = useTextureIds("wave");
  const hatch = tex("hatch");
  const lowest = Math.min(...data.map((d) => d.value));

  const label =
    props.title ??
    `${data.length} bars over time, from ${format(lowest)} to ${format(max)}.`;

  return (
    <Plot
      overlay={
        hover.at === null ? null : (
          <Tooltip x={hover.at.x} y={hover.at.y}>
            <TipText
              facts={[format(data[hover.at.key].value)]}
              lead={weekday(data[hover.at.key].date)}
            />
          </Tooltip>
        )
      }
    >
      {(width) => {
        const bottom = 24 + noteSpace(props.unitNote, width - 16, 16);
        const floor = height - bottom;

        const y = scaleLinear()
          .domain([Math.min(0, lowest), Math.max(0, max)])
          .nice(6)
          .range([floor, 8]);

        const m = {
          bottom,
          left: axisRoom(y.ticks(6), axisFormat),
          right: 0,
          top: 8,
        };

        const x = scaleBand<number>()
          .domain(data.map((_, i) => i))
          .range([m.left, width - m.right])
          .paddingInner(width < 460 ? 0.25 : 0.32)
          .paddingOuter(0.1);

        const bw = x.bandwidth();
        const narrow = width < 460;
        // Mondays: every week on a wide plot, every other week on a phone.
        const every = narrow ? 14 : 7;

        const ticks = data.flatMap((d, i) =>
          i % every === 0 ? [{ d, i }] : []
        );

        const tickLabels = dayTickLabels(ticks.map((t) => t.d.date));

        return (
          <ChartSvg
            height={height}
            label={label}
            leave={hover.clear}
            width={width}
          >
            <defs>
              <Hatch id={hatch} tone="fill-l4" />
            </defs>
            <YGrid
              format={axisFormat}
              left={m.left}
              right={width - m.right}
              y={y}
            />
            <g>
              {data.map((d, i) => {
                const left = x(i) ?? 0;
                const top = y(d.value);
                const zero = y(0);

                return (
                  <DimGroup
                    key={d.date.toISOString()}
                    dim={hover.dim(i)}
                    onPointerEnter={hover.enter(
                      i,
                      left + bw / 2,
                      Math.min(top, zero) - 4
                    )}
                  >
                    <HitRect
                      x={left - (x.step() - bw) / 2}
                      y={m.top}
                      width={x.step()}
                      height={floor - m.top}
                    />
                    {/* The wave: grow-y re-timed to overshoot and settle, 32ms after its left neighbour. */}
                    <WaveBar
                      bw={bw}
                      zero={zero}
                      // Too thin on a phone to carry hatch and outline both.
                      hatch={narrow ? undefined : hatch}
                      hero={heroIndex === i}
                      i={i}
                      left={left}
                      top={top}
                    />
                  </DimGroup>
                );
              })}
            </g>
            <DayTicks
              bw={bw}
              labels={tickLabels}
              ticks={ticks.map((t) => ({ at: x(t.i) ?? 0, d: t.d }))}
              y={floor + 16}
            />
            <FootNote height={height} text={props.unitNote} width={width} />
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
