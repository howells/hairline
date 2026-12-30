import { format as d3Format } from "d3-format";
import { scaleSqrt } from "d3-scale";
import { useContext, useState } from "react";

import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { DimGroup, TipText } from "../hover";
import { FootNote } from "../plot-note";
import { PrintWidth } from "../print";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { Stipple } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { clamp, noteSpace, sansWidth, stagger } from "../util";
import { DottyKey } from "./dotty-key";
import type { DottyGroup } from "./dotty-matrix.data";

interface DottyMatrixProps extends NoteProps {
  data: DottyGroup[];
  height?: number;
  format?: (v: number) => string;
  /** Name of grid cell `k` (0-based) for the tooltip, e.g. "Jan 2023". */
  cellLabel?: (k: number) => string;
  /** Unit after the value, e.g. "years gained". */
  noun?: string;
  /** Draw one plane large above the chart, its reading named (default true). */
  glyphKey?: boolean;
  /** The drawing's accessible title. */
  title?: string;
}

interface DotHover {
  g: number;
  k: number;
  x: number;
  y: number;
}

interface PlaneGeometry {
  a: number;
  b: number;
  cx: number;
  gap: number;
  halfW: number;
  /** Height the stack and any footnote need. */
  height: number;
  n: number;
  top: number;
}

const fmtGrouped = d3Format(",.2~f");

/** A hovered dot's anchor stands this far above its rim. */
const DOT_GAP = 4;

/** Where the tip's anchor sits above the strip under the stack. */
const TIP_GAP = 6;

/** Room under the stack for the tip, so it never covers a dot. */
const TIP_ROOM = 44;

/** Lightness is data: the first (most important) plane is the hero. */
const TONES = ["fill-hero", "fill-l2", "fill-l3", "fill-l4"];

const planeGeometry = (
  width: number,
  height: number,
  groups: number,
  n: number,
  noteH: number,
  /** Widest group name, set right of the planes. */
  labelW: number,
  step: number
): PlaneGeometry => {
  // In print every cell must be legible without lifting a plane.
  const stack = 1 + step * (groups - 1);

  const halfW = clamp(
    Math.min((height - 24 - noteH) / stack, (width - 14 - labelW) / 2),
    70,
    190
  );

  const a = halfW / (n - 1 + 1.55);

  return {
    a,
    b: a / 2,
    cx: (width - 2 * halfW - 14 - labelW) / 2 + halfW,
    gap: halfW * step,
    halfW,
    height: Math.min(height, Math.round(16 + halfW * stack + 8 + noteH)),
    n,
    top: 16 + halfW / 2,
  };
};

interface PlaneProps {
  /** Id of the stipple screen engraved on every plane. */
  screen: string;
  dim: boolean;
  g: number;
  geo: PlaneGeometry;
  group: DottyGroup;
  onHover: (h: DotHover) => void;
  radius: (v: number) => number;
}

const Plane = ({ dim, g, geo, group, onHover, radius, screen }: PlaneProps) => {
  const { a, b, cx, gap, halfW, n } = geo;
  const cy = geo.top + g * gap;
  const outline = `M${cx},${cy - halfW / 2}L${cx + halfW},${cy}L${cx},${cy + halfW / 2}L${cx - halfW},${cy}Z`;
  const tone = TONES.at(g) ?? "fill-l4";

  return (
    <DimGroup dim={dim}>
      <g className="fade" style={stagger(g)}>
        <path
          className="stroke-l5"
          d={outline}
          fill={paint(screen)}
          strokeWidth={1}
        />
      </g>
      {group.values.map((v, k) => {
        const i = Math.floor(k / n);
        const j = k % n;
        const x = cx + (j - i) * a;
        const y = cy + (i + j - (n - 1)) * b;
        const id = `${group.label}-${k}`;

        if (v <= 0) {
          return null;
        }

        return (
          <circle
            className={`pop ${tone}`}
            cx={x}
            cy={y}
            key={id}
            onPointerEnter={() => {
              onHover({ g, k, x, y: y - radius(v) - 4 });
            }}
            r={radius(v)}
            style={stagger(g * 12 + k, "dense")}
          />
        );
      })}
      <Label
        className="fade"
        middle
        muted={g !== 0}
        voice="label"
        x={cx + halfW + 14}
        y={cy}
      >
        {group.label}
      </Label>
    </DimGroup>
  );
};

/**
 * L8 Years gained. Groups × grid × amount: each group is an isometric plane
 * of dots (area = amount) on a fine stipple screen, stacked in space with the most important on top.
 */
export const DottyMatrix = (props: DottyMatrixProps) => {
  const { data } = props;
  const print = useContext(PrintWidth) !== undefined;
  const height = props.height ?? 440;
  const format = props.format ?? fmtGrouped;
  const cellLabel = props.cellLabel ?? ((k: number) => `Cell ${k + 1}`);
  const noun = props.noun ?? "";
  const [hover, setHover] = useState<DotHover | null>(null);
  const screen = useTextureIds("plane")("screen");

  const n = Math.max(
    2,
    Math.round(Math.sqrt(Math.max(...data.map((d) => d.values.length))))
  );

  const max = Math.max(1, ...data.flatMap((d) => d.values));

  return (
    <Plot>
      {(width) => {
        const geo = planeGeometry(
          width,
          height,
          data.length,
          n,
          noteSpace(props.unitNote, width - 16, 20),
          Math.max(0, ...data.map((d) => sansWidth(d.label, 10.7))),
          print ? 1.06 : 0.485
        );

        const scale = scaleSqrt()
          .domain([0, max])
          .range([0, geo.a * 0.3]);

        const radius = (v: number) => Math.max(2, scale(v));
        // Painter's order: the bottom plane first, so upper planes sit on top.
        const order = data.map((group, g) => ({ g, group })).toReversed();

        return (
          <>
            {props.glyphKey === false ? null : (
              <DottyKey
                cellLabel={cellLabel}
                format={format}
                group={data[0]}
                n={n}
                noun={noun}
                width={width}
              />
            )}
            <div className="relative">
              <ChartSvg
                height={geo.height + TIP_ROOM}
                label={`Stacked dot planes: ${data.map((d) => `${d.label} ${format(d.values.reduce((s, v) => s + v, 0))} ${noun}`.trim()).join(", ")}`}
                leave={() => {
                  setHover(null);
                }}
                title={props.title ?? "Isometric planes of dots, one per group"}
                width={width}
              >
                <defs>
                  <Stipple id={screen} tone="fill-l6" />
                </defs>
                {order.map(({ g, group }) => (
                  <Plane
                    dim={hover !== null && hover.g !== g}
                    g={g}
                    geo={geo}
                    group={group}
                    key={group.label}
                    onHover={setHover}
                    radius={radius}
                    screen={screen}
                  />
                ))}
                {hover === null ? null : (
                  <circle
                    className="stroke-ink pointer-events-none fill-none"
                    cx={hover.x}
                    cy={
                      hover.y + radius(data[hover.g].values[hover.k]) + DOT_GAP
                    }
                    r={radius(data[hover.g].values[hover.k]) + 3}
                    strokeWidth={1.5}
                  />
                )}
                <FootNote
                  height={geo.height}
                  text={props.unitNote}
                  width={width}
                />
              </ChartSvg>
              {hover === null ? null : (
                <Tooltip place="below" x={width / 2} y={geo.height - TIP_GAP}>
                  <TipText
                    facts={[
                      cellLabel(hover.k),
                      `${format(data[hover.g].values[hover.k])} ${noun}`.trim(),
                    ]}
                    lead={data[hover.g].label}
                  />
                </Tooltip>
              )}
            </div>
          </>
        );
      }}
    </Plot>
  );
};
