import { scaleBand } from "d3-scale";

import { fmtNumber } from "../../lib/format";
import type { NoteProps } from "../../schema/options";
import { Plot } from "../core";
import { DimGroup } from "../hover";
import { FootNote } from "../plot-note";
import { Pointer } from "../pointer";
import { HRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { Beads, EngravedRect, Hatch, Rules, Stipple } from "../texture";
import { TEXTURE_PITCH, paint, useTextureIds } from "../texture-ids";
import { NOTE_LINE, hasText, noteLines, sum } from "../util";
import { rungPitch, rungY } from "./rung-geometry";
import { Rungs } from "./rungs";
import { SeriesKey } from "./series-key";
import type { StackDatum } from "./stacked-rungs.data";
import { maxIndex } from "./util-b";

interface StackedRungsProps extends NoteProps {
  data: StackDatum[];
  /** Series names, bottom (darkest) first. At most three; "Part 1" and on by default. */
  series?: string[];
  /** Units per rung. */
  unit?: number;
  height?: number;
  format?: (v: number) => string;
  /** Index of the category whose bottom segment is drawn in the hero colour. */
  highlight?: number;
}

/*
 * Segment engraving, bottom first: solid dark rungs, a hatched block, then
 * broken (beaded) rungs. Every fifth solid rung reaches a little wider.
 */
const RUNG_CLASSES = ["fill-l2", "", ""];

/** Whole px a count-off rung reaches past its column on each side. */
const ACCENT_REACH = 2;

/** Tip swatches of the three engravings, bottom first. */
const SWATCHES = ["bg-l2", "bg-l4", "bg-l3"];

/** The middle segment: a hatched block rather than rungs. */
const HATCHED = 1;
const pick = (list: string[], k: number) => list[Math.min(k, list.length - 1)];

/** Key swatches that read as each segment's engraving: dark rules, light rules, dots. */
const KEY_LOOKS = [
  {
    Pattern: Rules,
    name: "key-0",
    pitch: TEXTURE_PITCH.dense,
    tone: "fill-l2",
  },
  {
    Pattern: Hatch,
    name: "key-1",
    pitch: TEXTURE_PITCH.hatch,
    tone: "fill-l3",
  },
  {
    Pattern: Stipple,
    name: "key-2",
    pitch: TEXTURE_PITCH.dense,
    tone: "fill-l3",
  },
] as const;

/** Rung slots a column needs: every part plus a one-rung gap between parts. */
const slotsOf = (d: StackDatum, unit: number) =>
  d.parts.reduce((a, p) => a + Math.round(p / unit), 0) +
  Math.max(0, d.parts.length - 1);

/** A stack's tip rows: each segment under its series' name, then the total. */
const tipRows = (
  d: StackDatum,
  partName: (k: number) => string,
  format: (v: number) => string
) => [
  ...d.parts.map((p, k) => ({
    name: partName(k),
    swatch: pick(SWATCHES, k),
    value: format(p),
  })),
  { name: "Total", value: format(sum(d.parts)) },
];

/** "Part 1" and on, one for each segment of the longest stack. */
const partNames = (data: StackDatum[]) =>
  Array.from(
    { length: Math.max(0, ...data.map((d) => d.parts.length)) },
    (_, k) => `Part ${k + 1}`
  );

/** The chart's text for a screen reader: every stack and its segments. */
const stacksLabel = (
  data: StackDatum[],
  partName: (k: number) => string,
  format: (v: number) => string
) =>
  data
    .map(
      (d) =>
        `${d.label} ${format(sum(d.parts))}: ${d.parts.map((p, k) => `${partName(k)} ${format(p)}`).join(" · ")}`
    )
    .join("; ");

/** Only the bottom rungs count off in fives; beads carry no accent. */
const accentOf = (hero: boolean, k: number) => {
  if (k > 0) {
    return "";
  }

  return hero ? "fill-hero" : "fill-l2";
};

interface Segment {
  id: string;
  k: number;
  n: number;
  start: number;
  value: number;
}

const segmentsOf = (d: StackDatum, unit: number) => {
  const segments: Segment[] = [];
  let slot = 0;

  for (const [k, value] of d.parts.entries()) {
    const n = Math.round(value / unit);
    segments.push({ id: `${d.label}-part-${k}`, k, n, start: slot, value });
    slot += n + 1;
  }

  return segments;
};

interface ColumnProps {
  /** Pattern id of the beads for the top segment. */
  beads: string;
  /** Pattern id of the middle segment's hatch. */
  hatch: string;
  bw: number;
  datum: StackDatum;
  dim: boolean;
  floor: number;
  format: (v: number) => string;
  hero: boolean;
  index: number;
  left: number;
  pitch: number;
  unit: number;
}

/** One category: its stacked segments, each segment's count beside it, the total on top. */
const Column = ({
  beads,
  hatch,
  bw,
  datum,
  dim,
  floor,
  format,
  hero,
  index,
  left,
  pitch,
  unit,
}: ColumnProps) => {
  const top = rungY(floor, slotsOf(datum, unit) - 1, pitch);
  const segments = segmentsOf(datum, unit);

  return (
    <DimGroup dim={dim}>
      {segments.map((seg) => (
        <g key={seg.id}>
          {seg.k === HATCHED && seg.n > 0 ? (
            <EngravedRect
              className="grow-y stroke-l5"
              fill={paint(hatch)}
              height={
                Math.round(floor) -
                seg.start * pitch -
                rungY(floor, seg.start + seg.n - 1, pitch)
              }
              width={bw}
              x={left}
              y={rungY(floor, seg.start + seg.n - 1, pitch)}
            />
          ) : (
            <Rungs
              accent={accentOf(hero, seg.k)}
              className={
                hero && seg.k === 0 ? "fill-hero" : pick(RUNG_CLASSES, seg.k)
              }
              fill={seg.k >= 2 ? paint(beads) : undefined}
              floor={floor}
              from={seg.start}
              id={seg.id}
              left={left}
              n={seg.n}
              order={seg.start * 0.35 + index * 2}
              pitch={pitch}
              reach={ACCENT_REACH}
              width={bw}
            />
          )}
          {seg.n > 0 ? (
            <Label
              dy="0.35em"
              order={index + seg.k}
              voice="axis"
              x={left + bw + 7}
              y={Math.round(floor) - (seg.start + seg.n / 2) * pitch}
            >
              {format(seg.value)}
            </Label>
          ) : null}
        </g>
      ))}
      <Label
        anchor="middle"
        order={index + 3}
        voice="value"
        x={left + bw / 2}
        y={top - 14}
      >
        {format(sum(datum.parts))}
      </Label>
      <Label
        anchor="middle"
        muted
        voice="label"
        x={left + bw / 2}
        y={floor + 18}
      >
        {datum.label}
      </Label>
    </DimGroup>
  );
};

/**
 * F7 Stacked counts. Each category is one stack of 2px rungs split into up to
 * three engravings (dark rungs, a hatched block, beaded rungs) with a one-rung gap
 * between segments. The leader's bottom segment is in ink. Segment counts sit beside the stack, the total on top.
 */
export const StackedRungs = (props: StackedRungsProps) => {
  const { data } = props;

  const series = props.series ?? partNames(data);

  const unit = props.unit ?? 1;
  const height = props.height ?? 440;
  const format = props.format ?? fmtNumber;
  const hasNote = hasText(props.unitNote);
  const ids = useTextureIds("stack");
  const partName = (k: number) => series[k] ?? "";

  const label = stacksLabel(data, partName, format);

  return (
    <Plot>
      {(width) => {
        const plotW = Math.min(width - 32, data.length * 135);
        const x0 = (width - plotW) / 2;

        const x = scaleBand()
          .domain(data.map((d) => d.label))
          .range([x0, x0 + plotW])
          .paddingInner(0.3)
          .paddingOuter(0.3);

        const band = x.bandwidth();
        const labelRoom = width < 440 ? 18 : 26;
        const bw = Math.max(4, Math.round(Math.min(56, band - labelRoom - 6)));
        const notes = noteLines(props.unitNote, width - 24);

        const floor = Math.round(
          height -
            (hasNote ? 50 : 30) -
            Math.max(0, notes.length - 1) * NOTE_LINE
        );

        const pitch = rungPitch(
          floor - 52,
          Math.max(...data.map((d) => slotsOf(d, unit))),
          10
        );

        const hero = props.highlight ?? maxIndex(data.map((d) => sum(d.parts)));

        // The tip stands on the foot of its own column: it covers only the
        // stack it reads out, never a neighbour's total or segment.
        const stops = data.map((d, i) => ({
          above: 8,
          clear: (bw + labelRoom) / 2,
          key: i,
          lead: d.label,
          rows: tipRows(d, partName, format),
          x: (x(d.label) ?? 0) + band / 2,
          y: floor,
        }));

        return (
          <Pointer
            axis="x"
            height={height}
            reach={x.step()}
            stops={stops}
            width={width}
          >
            {(pointer) => (
              <ChartSvg
                height={height}
                label={label}
                width={width}
                {...pointer.svg}
              >
                <defs>
                  <Beads id={ids("beads")} tone="fill-l3" />
                  <Hatch id={ids("hatch")} tone="fill-l3" />
                  {KEY_LOOKS.map((look) => (
                    <look.Pattern
                      id={ids(look.name)}
                      key={look.name}
                      pitch={look.pitch}
                      tone={look.tone}
                    />
                  ))}
                </defs>
                <SeriesKey
                  align="end"
                  items={series.slice(0, KEY_LOOKS.length).map((name, k) => ({
                    fill: paint(ids(KEY_LOOKS[k].name)),
                    name,
                  }))}
                  x={Math.round(x0 + plotW)}
                  y={16}
                />
                <HRule
                  x0={Math.round(x0)}
                  x1={Math.round(x0 + plotW)}
                  y={floor}
                />
                {data.map((d, i) => (
                  <Column
                    beads={ids("beads")}
                    hatch={ids("hatch")}
                    bw={bw}
                    datum={d}
                    dim={pointer.key !== null && pointer.key !== i}
                    floor={floor}
                    format={format}
                    hero={hero === i}
                    index={i}
                    key={d.label}
                    left={(x(d.label) ?? 0) + band / 2 - (bw + labelRoom) / 2}
                    pitch={pitch}
                    unit={unit}
                  />
                ))}
                <FootNote
                  gutter={12}
                  height={height}
                  text={props.unitNote}
                  width={width}
                />
              </ChartSvg>
            )}
          </Pointer>
        );
      }}
    </Plot>
  );
};
