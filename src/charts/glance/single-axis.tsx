import { format as d3format } from "d3-format";
import { scaleSqrt } from "d3-scale";
import type { ScalePower } from "d3-scale";
import { useContext, useState } from "react";

import type { NoteProps } from "../../schema/options";
import { crisp } from "../axes";
import { Plot, Tooltip } from "../core";
import { DimGroup, TipText } from "../hover";
import { FootNote } from "../plot-note";
import { PrintWidth } from "../print";
import { HRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { Hatch } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { noteSpace, ranks, sansWidth, stagger } from "../util";
import type { SingleAxisRow } from "./single-axis.data";

interface SingleAxisProps extends NoteProps {
  data: SingleAxisRow[];
  height?: number;
  /** Labels for the columns; numbered from 1 by default. */
  columns?: string[];
  /** Column indices that get an axis label; each quarter of the run by default. */
  ticks?: number[];
  format?: (v: number) => string;
  /** Unit after a value in the tooltip, e.g. "m". */
  unit?: string;
  /** Clock the hours are read on, shown after the axis and in the tooltip. */
  zone?: string;
  /** The accessible name; the default reads the data. */
  title?: string;
  /** Index of the row to draw in the hero colour. */
  highlight?: number;
}

interface Cell {
  c: number;
  r: number;
  x: number;
  y: number;
}

interface Grid {
  cx: (c: number) => number;
  cy: (i: number) => number;
  pitch: number;
  rad: ScalePower<number, number>;
  step: number;
}

interface RowProps {
  fill: string;
  /** Engraved pattern fill; omit for solid circles. */
  pattern?: string;
  grid: Grid;
  i: number;
  labelClass: string;
  row: SingleAxisRow;
  dimmed: boolean;
  x0: number;
  x1: number;
}

const oneDp = d3format(",.1f");

/** Words joined by spaces, the missing ones left out. */
const words = (...parts: (string | undefined)[]) =>
  parts.filter((part) => part !== undefined).join(" ");

/** One station: its own axis line, label and a circle per non-empty hour. */
const Row = (p: RowProps) => {
  const y = crisp(p.grid.cy(p.i));

  return (
    <DimGroup dim={p.dimmed}>
      <HRule kind="rule" x0={p.x0} x1={p.x1} y={p.grid.cy(p.i)} />
      <Label className={p.labelClass} dy="0.35em" voice="label" x={0} y={y}>
        {p.row.label}
      </Label>
      {p.row.values.map((v, c) =>
        v > 0 ? (
          <circle
            key={`${p.row.label}-${String(c)}`}
            className={`pop ${p.fill}`}
            fill={p.pattern}
            style={stagger(c + p.i * 2, "fine")}
            cx={p.grid.cx(c)}
            cy={y}
            r={Math.max(2, p.grid.rad(v))}
            strokeWidth={1}
          />
        ) : null
      )}
    </DimGroup>
  );
};

/** Hit targets: one per cell, including empty hours. */
const HitCells = (p: {
  columns: string[];
  data: SingleAxisRow[];
  grid: Grid;
  onEnter: (cell: Cell) => void;
}) => (
  <g className="fill-transparent">
    {p.data.map((d, i) =>
      p.columns.map((col, c) => (
        <rect
          key={`${d.label}-${col}`}
          x={p.grid.cx(c) - p.grid.step / 2}
          y={p.grid.cy(i) - p.grid.pitch / 2}
          width={p.grid.step}
          height={p.grid.pitch}
          onPointerEnter={() => {
            p.onEnter({
              c,
              r: i,
              x: p.grid.cx(c),
              y: p.grid.cy(i) - Math.max(4, p.grid.rad(d.values[c])) - 4,
            });
          }}
        />
      ))
    )}
  </g>
);

/** Screen-reader summary: each row's highest column. */
const describe = (
  data: SingleAxisRow[],
  columns: string[],
  format: (v: number) => string,
  unit: string | undefined,
  zone: string | undefined
) =>
  `${data.length} rows by ${columns.length} columns: ${data
    .map((d) => {
      const high = Math.max(...d.values);

      return words(
        d.label,
        "highest",
        format(high),
        unit,
        "at",
        columns[d.values.indexOf(high)],
        zone
      );
    })
    .join(", ")}`;

/**
 * G14 Punch card. One row per series, each on its own hairline axis; circle
 * area = value. The row with
 * the highest total (or the highlight) is solid ink; every other row's
 * circles are hatched over a paper ground inside a 1px outline, so neighbours
 * overlap cleanly.
 */
export const SingleAxis = (props: SingleAxisProps) => {
  const print = useContext(PrintWidth) !== undefined;
  const { data } = props;
  const height = props.height ?? 400;
  const n = data[0]?.values.length ?? 24;

  const columns =
    props.columns ?? Array.from({ length: n }, (_, c) => String(c + 1));

  const ticks = props.ticks ?? [0, 1, 2, 3].map((q) => Math.floor((q * n) / 4));
  const format = props.format ?? oneDp;
  const { unit, zone } = props;
  const [hover, setHover] = useState<Cell | null>(null);
  const totals = data.map((d) => d.values.reduce((s, v) => s + v, 0));
  const rank = ranks(totals);
  const heroIndex = props.highlight ?? rank.indexOf(0);
  const tex = useTextureIds("punch");
  const max = Math.max(...data.flatMap((d) => d.values));
  const label = props.title ?? describe(data, columns, format, unit, zone);

  return (
    <Plot
      overlay={
        hover === null ? null : (
          <Tooltip x={hover.x} y={hover.y}>
            <TipText
              facts={[words(format(data[hover.r].values[hover.c]), unit)]}
              lead={words(data[hover.r].label, columns[hover.c], zone)}
            />
          </Tooltip>
        )
      }
    >
      {(width) => {
        const m = {
          bottom: 28 + noteSpace(props.unitNote, width - 16, 18),
          // Room for the longest station name.
          left:
            Math.ceil(Math.max(...data.map((d) => sansWidth(d.label, 12)))) +
            12,
          right: 0,
          top: 14,
        };

        // A circle may reach 0.95 of a step, so the last hour's overhangs its
        // column by 0.45 of a step; the axis stops short to keep it inside.
        const step = (width - m.left - m.right) / (n + 0.45);

        // Rows close up when the hours are narrow and the circles small.
        const pitch = Math.min(
          (height - m.top - m.bottom) / data.length,
          Math.max(28, step * 3.2)
        );

        const svgH = Math.round(m.top + pitch * data.length + m.bottom);

        // On paper no hover can separate overlapping circles.
        const reach = width < 460 ? 0.65 : 0.95;

        const grid: Grid = {
          cx: (c) => m.left + step * (c + 0.5),
          cy: (i) => m.top + pitch * (i + 0.5),
          pitch,
          rad: scaleSqrt()
            .domain([0, max])
            .range([0, Math.min(pitch * 0.46, step * (print ? 0.46 : reach))]),
          step,
        };

        const floor = svgH - m.bottom;

        return (
          <ChartSvg
            height={svgH}
            label={label}
            leave={() => {
              setHover(null);
            }}
            width={width}
          >
            <defs>
              <Hatch id={tex("hatch")} tone="fill-l4" />
            </defs>
            {data.map((d, i) => (
              <Row
                key={d.label}
                dimmed={hover !== null && hover.r !== i}
                fill={heroIndex === i ? "fill-hero stroke-paper" : "stroke-l5"}
                pattern={heroIndex === i ? undefined : paint(tex("hatch"))}
                grid={grid}
                i={i}
                labelClass={heroIndex === i ? "fill-text" : "fill-muted"}
                row={d}
                x0={m.left}
                x1={width - m.right}
              />
            ))}
            <HitCells
              columns={columns}
              data={data}
              grid={grid}
              onEnter={setHover}
            />
            {ticks.map((c) => (
              <Label
                anchor="middle"
                key={columns[c]}
                voice="axis"
                x={grid.cx(c)}
                y={floor + 16}
              >
                {columns[c]}
              </Label>
            ))}
            {zone === undefined ? null : (
              <Label
                anchor="end"
                voice="axis"
                x={width - m.right}
                y={floor + 16}
              >
                {zone}
              </Label>
            )}
            <FootNote height={svgH} text={props.unitNote} width={width} />
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
