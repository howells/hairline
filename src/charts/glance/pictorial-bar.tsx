import { tickStep } from "d3-array";

import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { useHover, useSvgId } from "../hooks";
import { DimGroup, HitRect, TipText } from "../hover";
import { FootNote } from "../plot-note";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { Hatch } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { noteSpace, stagger } from "../util";
import type { PictorialDatum } from "./pictorial-bar.data";
import { labelRoom, plain, rankTones } from "./util-a";

interface PictorialBarProps extends NoteProps {
  data: PictorialDatum[];
  /** Amount one icon stands for (same units as `value`); a round step by default. */
  unit?: number;
  height?: number;
  format?: (v: number) => string;
  /** Footnote. */
  /** Index of the row to draw in the hero colour. */
  highlight?: number;
}

interface Row {
  datum: PictorialDatum;
  i: number;
  /** Icons' worth, fractional. */
  n: number;
  cy: number;
  /** Where the counted pages are cut off on each line, on a whole pixel. */
  cuts: number[];
}

interface Geometry {
  x0: number;
  pitch: number;
  /** Icon box in whole px. */
  iw: number;
  ih: number;
  /** Lines of pages per track: two on a phone, so the pages stay legible. */
  lines: number;
  /** Pages on one line. */
  perLine: number;
  rowH: number;
  slots: number;
}

/** Gap between a track's two lines of pages, px. */
const LINE_GAP = 2;

/** Clear space between two tracks on a phone, several times the line gap. */
const TRACK_GAP = 22;

/** The most icons the default `unit` lets a track hold. */
const DEFAULT_SLOTS = 12;

/** The page's proportions: 18 × 24, its top corner folded over. */
const ICON_W = 18;
const ICON_H = 24;
const FOLD = 7.5 / 18;

/** Room for the longest row name and the gap before the icons. */
const nameRoom = (data: PictorialDatum[]) =>
  labelRoom(
    data.map((d) => d.label),
    "t-label"
  ) + 18;

/**
 * Where the icons start: after the names, moved right so the whole row (names,
 * icons and values) is centred when the icons stop growing before the plot ends.
 */
const rowOrigin = (
  width: number,
  names: number,
  track: number,
  valueW: number
) =>
  names +
  Math.max(0, Math.floor((width - names - track - 10 - valueW - 4) / 2));

/** Width of the widest value label. */
const valueWidth = (data: PictorialDatum[], format: (v: number) => string) =>
  labelRoom(
    data.map((d) => format(d.value)),
    "t-value"
  );

/**
 * A page outline in a `w` × `h` box of whole pixels: a 1px rule on the
 * pixel grid, the top right corner folded over. `body` is the closed page,
 * `fold` the crease.
 */
const pagePaths = (w: number, h: number) => {
  const f = Math.max(2, Math.round(w * FOLD));
  const r = w - 0.5;
  const b = h - 0.5;

  return {
    body: `M0.5 0.5H${r - f}L${r} ${0.5 + f}V${b}H0.5Z`,
    fold: `M${r - f} 0.5V${0.5 + f}H${r}`,
  };
};

interface PageGlyphProps {
  /** Pattern fill for a counted page; omit for an empty one. */
  fill?: string;
  h: number;
  /** Outline tone class. */
  tone: string;
  w: number;
  x: number;
  y: number;
}

/**
 * One page glyph, translated to its own whole-pixel corner so its texture
 * starts the same way inside every page.
 */
const PageGlyph = (p: PageGlyphProps) => {
  const d = pagePaths(p.w, p.h);

  return (
    <g
      className={`${p.tone} shape-crisp`}
      fill="none"
      strokeLinejoin="round"
      strokeWidth={1}
      transform={`translate(${p.x} ${p.y})`}
    >
      <path
        className={p.fill === undefined ? "fill-paper" : undefined}
        d={d.body}
        fill={p.fill}
      />
      <path d={d.fold} />
    </g>
  );
};

interface RowProps {
  row: Row;
  g: Geometry;
  /** The inked row: its pages and value in ink, the others in grey. */
  hero: boolean;
  id: string;
  /** Pattern fill of this row's counted pages. */
  texture: string;
  width: number;
  dim: boolean;
  label: string;
  onEnter: () => void;
}

/** One track: the empty pages, the counted pages clipped to the value, the value after the track. */
const PictorialRow = ({
  row,
  g,
  hero,
  id,
  texture,
  width,
  dim,
  label,
  onEnter,
}: RowProps) => {
  const top = Math.round(
    row.cy - (g.lines * g.ih + (g.lines - 1) * LINE_GAP) / 2
  );

  const icons = Array.from({ length: g.slots }, (_, k) => ({
    id: `${row.datum.label}-${k}`,
    x: Math.round(g.x0 + (k % g.perLine) * g.pitch + (g.pitch - g.iw) / 2),
    y: top + Math.floor(k / g.perLine) * (g.ih + LINE_GAP),
  }));

  return (
    <DimGroup dim={dim} onPointerEnter={onEnter}>
      <HitRect x={0} y={row.cy - g.rowH / 2} width={width} height={g.rowH} />
      <Label
        anchor="end"
        dy="0.35em"
        muted
        voice="label"
        x={g.x0 - 14}
        y={row.cy}
      >
        {row.datum.label}
      </Label>
      <g>
        {icons.map((ic) => (
          <PageGlyph
            key={ic.id}
            h={g.ih}
            tone="stroke-l5"
            w={g.iw}
            x={ic.x}
            y={ic.y}
          />
        ))}
      </g>
      <g clipPath={`url(#${id}-c${row.i})`}>
        {icons.map((ic) => (
          <PageGlyph
            key={ic.id}
            fill={texture}
            h={g.ih}
            tone={hero ? "stroke-ink" : "stroke-l3"}
            w={g.iw}
            x={ic.x}
            y={ic.y}
          />
        ))}
      </g>
      <Label
        dy="0.35em"
        muted={!hero}
        order={row.i + 4}
        tier="series"
        voice="value"
        x={g.x0 + g.perLine * g.pitch + 10}
        y={row.cy}
      >
        {label}
      </Label>
    </DimGroup>
  );
};

/** One clip per track: a rect per line of pages, cut at the value. */
const TrackClips = (p: { g: Geometry; id: string; rows: Row[] }) => {
  const blockH = p.g.lines * p.g.ih + (p.g.lines - 1) * LINE_GAP;

  return (
    <>
      {p.rows.map((r) => (
        <clipPath key={r.datum.label} id={`${p.id}-c${r.i}`}>
          {r.cuts.map((cut, line) => (
            <rect
              // One rect per line of pages, top line first.
              key={`line-${String(line)}`}
              className="grow-x"
              style={stagger(r.i + line, "series")}
              x={p.g.x0}
              y={r.cy - blockH / 2 + line * (p.g.ih + LINE_GAP) - 1}
              width={cut - p.g.x0}
              height={p.g.ih + 2}
            />
          ))}
        </clipPath>
      ))}
    </>
  );
};

/**
 * G5 Each row is a track of page glyphs; one page = `unit`. Every page is a 1px outline; the counted pages are filled with
 * the row's hatch and the last is cut to the remainder. Only the biggest
 * row is inked; the others are engraved in one grey.
 */
export const PictorialBar = (props: PictorialBarProps) => {
  const { data } = props;

  const unit =
    props.unit ??
    tickStep(0, Math.max(...data.map((d) => d.value)), DEFAULT_SLOTS);

  const height = props.height ?? 320;
  const format = props.format ?? plain;
  const id = useSvgId("pict");
  const tex = useTextureIds("pict");
  const hover = useHover<number>();

  // The biggest row in ink; every other row's filled icons at one grey.
  const tones = rankTones(
    data.map((d) => d.value),
    [0, 4]
  );

  const isHero = (i: number) =>
    props.highlight === undefined ? tones[i] === 0 : props.highlight === i;

  const slots = Math.ceil(Math.max(...data.map((d) => d.value)) / unit);
  const label = `One icon = ${format(unit)}. ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}`;

  return (
    <Plot
      overlay={
        hover.at === null ? null : (
          <Tooltip x={hover.at.x} y={hover.at.y}>
            <TipText
              facts={[format(data[hover.at.key].value)]}
              lead={data[hover.at.key].label}
            />
          </Tooltip>
        )
      }
    >
      {(width) => {
        // Room for the longest row label, set flush right against the icons.
        const names = nameRoom(data);
        // The values stand in one column after the track.
        const valueW = valueWidth(data, format);
        const right = Math.max(48, valueW + 18);
        const lines = width < 460 ? 2 : 1;
        const perLine = Math.ceil(slots / lines);
        const pitch = Math.min(30, (width - names - right) / perLine);
        const x0 = rowOrigin(width, names, perLine * pitch, valueW);
        const scale = Math.min(1.1, (pitch * 0.82) / ICON_W);
        const noteH = noteSpace(props.unitNote, width - 16, 22);

        const ih = Math.round(ICON_H * scale);

        // On a phone the two lines of one track sit close and the tracks apart.
        const rowH =
          width < 460
            ? lines * ih + (lines - 1) * LINE_GAP + TRACK_GAP
            : (height - 16 - noteH) / data.length;

        const svgH = 16 + rowH * data.length + noteH;

        const g: Geometry = {
          ih,
          iw: Math.round(ICON_W * scale),
          lines,
          perLine,
          pitch,
          rowH,
          slots,
          x0,
        };

        const rows: Row[] = data.map((datum, i) => {
          const n = datum.value / unit;

          return {
            cuts: Array.from({ length: lines }, (_, line) => {
              const count = Math.max(0, Math.min(perLine, n - line * perLine));
              const whole = Math.floor(count);

              return count >= perLine
                ? x0 + perLine * pitch
                : Math.round(
                    x0 +
                      whole * pitch +
                      (pitch - g.iw) / 2 +
                      (count - whole) * g.iw
                  );
            }),
            cy: 8 + (i + 0.5) * g.rowH,
            datum,
            i,
            n,
          };
        });

        return (
          <ChartSvg
            height={svgH}
            label={label}
            leave={hover.clear}
            width={width}
          >
            <defs>
              <Hatch id={tex("row")} tone="fill-l3" />
              <Hatch id={tex("hero")} tone="fill-hero" />
              <TrackClips g={g} id={id} rows={rows} />
            </defs>
            {rows.map((r) => (
              <PictorialRow
                key={r.datum.label}
                row={r}
                g={g}
                hero={isHero(r.i)}
                id={id}
                texture={paint(tex(isHero(r.i) ? "hero" : "row"))}
                width={width}
                dim={hover.dim(r.i)}
                label={format(r.datum.value)}
                onEnter={hover.enter(
                  r.i,
                  x0 + Math.min(r.n, perLine) * pitch,
                  r.cy - (lines * g.ih + (lines - 1) * LINE_GAP) / 2 - 4
                )}
              />
            ))}
            <FootNote height={svgH} text={props.unitNote} width={width} />
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
