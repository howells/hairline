import { tickStep } from "d3-array";

import { fmtInt } from "../../lib/format";
import type { HeroContext } from "../../schema/hero";
import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { contextClass, heroKeys, heroLast } from "../hero";
import { useHover } from "../hooks";
import { DimGroup, HitRect, TipText } from "../hover";
import { FootNote } from "../plot-note";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { PixelLine } from "../texture";
import { clamp, noteSpace, sansWidth, stagger } from "../util";
import type { DotCascadeDatum } from "./dot-cascade.data";

interface DotCascadeProps extends NoteProps {
  data: DotCascadeDatum[];
  /** Value one tick stands for. Defaults to a round step, about 20 ticks to the largest. */
  unit?: number;
  /** Sort ascending (the staircase). Default true. */
  sort?: boolean;
  height?: number;
  format?: (v: number) => string;
  /** Words after the value in the tooltip, e.g. "puzzles". */
  noun?: string;
  /** The drawing's accessible title. */
  title?: string;
  /** Labels of the columns drawn in ink, above the rest. Defaults to the last (largest). */
  hero?: string[];
  /** How the other columns are drawn: a pale `grey` (default), or `opacity`, the ink at low opacity. */
  context?: HeroContext;
}

interface CascadeLayout {
  /** Width of the 2px cap that tops each column. */
  capW: number;
  colX: (i: number) => number;
  dy: number;
  floorY: (x: number) => number;
  gap: number;
  /** Height the columns, labels and any footnote need. */
  height: number;
  pitch: number;
  /** Width of each 1px unit tick. */
  tickW: number;
  /** How steeply the names run up to their columns, degrees. */
  tilt: number;
}

const cascadeLayout = (
  width: number,
  height: number,
  counts: number[],
  labels: string[],
  noteH: number
): CascadeLayout => {
  // Room left of the first column for the names that run out past it.
  const lead = (p: number) =>
    Math.max(
      0,
      ...labels.map((l, i) => sansWidth(l, 11) * 0.65 - (i + 0.5) * p)
    );

  let pitch = clamp((width - 40) / counts.length, 16, 38);

  while (pitch > 16 && pitch * counts.length + lead(pitch) > width) {
    pitch -= 0.25;
  }

  const spare = width - pitch * counts.length;
  const x0 = Math.max(lead(pitch), spare / 2) + pitch / 2;
  const colX = (i: number) => x0 + i * pitch;
  // One shallow angle for every name, steeper only where columns crowd.
  const tilt = pitch < 26 ? 55 : 45;
  const rad = (tilt * Math.PI) / 180;

  // The floor sits as low as the rotated labels hanging off it allow.
  const drop = Math.max(
    0,
    ...labels.map(
      (l, i) => 16 + sansWidth(l, 11) * Math.sin(rad) - (colX(i) - x0) * 0.32
    )
  );

  const floor0 = height - 6 - noteH - drop;
  const floorY = (x: number) => floor0 - (x - x0) * 0.32;
  const gap = 14;

  // Vertical dot pitch: the tallest column (above its own floor) must clear the top.
  const room = counts.map((k, i) =>
    k > 1 ? (floorY(colX(i)) - gap - 34) / (k - 1) : 99
  );

  // A whole-pixel pitch, so every tick in a column sits on the pixel grid.
  const dy = Math.floor(clamp(Math.min(...room), 4, 10));

  // When the dot pitch tops out, the columns fall short of the top: lift the
  // whole cascade by the spare room and shorten the plot to match.
  const slack = Math.max(
    0,
    Math.min(...counts.map((k, i) => floorY(colX(i)) - gap - (k - 1) * dy - 34))
  );

  return {
    capW: Math.round(Math.min(pitch * 0.6, 14)),
    colX,
    dy,
    floorY: (x) => floorY(x) - slack,
    gap,
    height: height - slack,
    pitch,
    tickW: Math.round(Math.min(pitch * 0.4, 9)),
    tilt,
  };
};

interface ColumnProps {
  context: HeroContext | undefined;
  count: number;
  datum: DotCascadeDatum;
  dim: boolean;
  format: (v: number) => string;
  hero: boolean;
  i: number;
  layout: CascadeLayout;
  onEnter: (x: number, y: number) => void;
}

const Column = ({
  context,
  count,
  datum,
  dim,
  format,
  hero,
  i,
  layout,
  onEnter,
}: ColumnProps) => {
  const { capW, colX, dy, floorY, gap, pitch, tickW, tilt } = layout;
  const x = colX(i);
  const base = Math.round(floorY(x) - gap);
  const topY = base - (count - 1) * dy;
  const units = Array.from({ length: count - 1 }, (_, r) => r);

  return (
    <DimGroup
      dim={dim}
      onPointerEnter={() => {
        onEnter(x, topY - 22);
      }}
    >
      <HitRect
        height={floorY(x) - topY + 70}
        width={pitch}
        x={x - pitch / 2}
        y={topY - 26}
      />
      {units.map((r) => (
        <rect
          className={`pop ${hero ? "fill-l3" : contextClass(context, "fill")}`}
          height={1}
          key={`${datum.label}-${r}`}
          style={stagger(i * 2 + r, "fine")}
          width={tickW}
          x={Math.round(x - tickW / 2)}
          y={base - r * dy}
        />
      ))}
      <rect
        className={`pop ${hero ? "fill-hero" : contextClass(context, "fill")}`}
        height={2}
        style={stagger(i * 2 + count, "fine")}
        width={capW}
        x={Math.round(x - capW / 2)}
        y={topY - 1}
      />
      <Label
        anchor="middle"
        order={i}
        tier="mark"
        voice={hero ? "value" : "axis"}
        x={x}
        y={topY - 9}
      >
        {format(datum.value)}
      </Label>
      <Label
        anchor="end"
        middle
        muted
        transform={`translate(${x},${floorY(x) + 10}) rotate(${-tilt})`}
        voice="label"
      >
        {datum.label}
      </Label>
    </DimGroup>
  );
};

/**
 * L2 Named mates. Ranked counts as columns of 1px unit ticks (one tick =
 * `unit`) at one even pitch, rising off a slanted floor, so the
 * ranking reads as a staircase. A 2px cap tops each column, its value above.
 */
export const DotCascade = (props: DotCascadeProps) => {
  const raw = props.data;

  const data =
    props.sort === false ? raw : raw.toSorted((a, b) => a.value - b.value);

  const unit =
    props.unit ?? tickStep(0, Math.max(...data.map((d) => d.value)), 20);

  const height = props.height ?? 440;
  const format = props.format ?? fmtInt;
  const hover = useHover<number>();
  const last = data.at(-1)?.label;
  const heroes = heroKeys(props.hero, last === undefined ? [] : [last]);
  const counts = data.map((d) => Math.max(1, Math.ceil(d.value / unit)));

  return (
    <Plot
      overlay={
        hover.at === null ? null : (
          <Tooltip x={hover.at.x} y={hover.at.y}>
            <TipText
              facts={[
                [format(data[hover.at.key].value), props.noun]
                  .filter(Boolean)
                  .join(" "),
              ]}
              lead={data[hover.at.key].label}
            />
          </Tooltip>
        )
      }
    >
      {(width) => {
        const layout = cascadeLayout(
          width,
          height,
          counts,
          data.map((d) => d.label),
          noteSpace(props.unitNote, width - 16, 20)
        );

        const fx0 = layout.colX(0) - layout.pitch * 0.7;
        const fx1 = layout.colX(data.length - 1) + layout.pitch * 0.7;

        return (
          <ChartSvg
            height={layout.height}
            label={`Ranked counts: ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}`}
            leave={hover.clear}
            title={props.title ?? "Ranked counts as stacked unit ticks"}
            width={width}
          >
            <PixelLine
              className="fade"
              tone="fill-l5"
              x0={fx0}
              x1={fx1}
              y0={layout.floorY(fx0)}
              y1={layout.floorY(fx1)}
            />
            {heroLast([...data.keys()], (i) => heroes.has(data[i].label)).map(
              (i) => (
                <Column
                  context={props.context}
                  count={counts[i]}
                  datum={data[i]}
                  dim={hover.dim(i)}
                  format={format}
                  hero={heroes.has(data[i].label)}
                  i={i}
                  key={data[i].label}
                  layout={layout}
                  onEnter={hover.showAt(i)}
                />
              )
            )}
            <FootNote
              height={layout.height}
              text={props.unitNote}
              width={width}
            />
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
