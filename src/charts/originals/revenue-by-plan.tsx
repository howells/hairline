import { fmtNumber, fmtSignedPct } from "../../lib/format";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { DimGroup, HitRect } from "../hover";
import { TICK } from "../marks";
import { HRule, Stem, VRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { CrossHatch, DotScreen, EngravedRect, Hatch } from "../texture";
import { paint, TEXTURE_PITCH, useTextureIds } from "../texture-ids";
import { clamp, sansWidth, stagger, sum } from "../util";
import type { PlanRevenue } from "./revenue-by-plan.data";

/** Baseline of the 0–100% scale, and the rule the ticks hang from. */
const SCALE_Y = 10;
const RULE_Y = 24;

/** The slim engraved bar under the ticks, one texture per good. */
const BAR_Y = RULE_Y + TICK.xl + 6;

/** The dimension mark: a gap under the bar, then a 1px tick down to the label. */
const DIM_GAP = 4;

/** Baselines of the label block's three lines, from the bar's foot. */
const NAME_Y = 34;
const SHARE_Y = 51;
const MONEY_Y = 67;

/** Two label blocks closer than this are set at two heights. */
const BLOCK_GAP = 20;

/** How far the second height drops: the block's three lines. */
const DROP = 56;

/** Growth columns: width, and the room kept over the tallest for its value. */
const COL_W = 16;
const COL_TOP = 112;
const VALUE_ROOM = 20;

/** Room under the growth baseline for its note. */
const NOTE_ROOM = 22;

/** Ruler tick tones by rank: the dearest good in ink, the rest down the ramp. */
const TONES = ["stroke-ink", "stroke-l2", "stroke-l3", "stroke-l4"];

/** The 0% and 100% labels sit inside the ruler's ends. */
const scaleAnchor = (f: number) => {
  if (f === 0) {
    return "start";
  }

  return f === 1 ? "end" : "middle";
};

/**
 * Each good's texture on paper, by rank: the largest crosshatched in ink,
 * then hatches that turn and lighten, and a dot screen for the smallest.
 */
const Textures = ({ tex }: { tex: (name: string) => string }) => (
  <defs>
    <CrossHatch id={tex("0")} tone="fill-hero" />
    <Hatch angle="rising" id={tex("1")} tone="fill-l2" />
    <Hatch angle="falling" id={tex("2")} tone="fill-l3" />
    <DotScreen id={tex("3")} r={1} tone="fill-l3" />
  </defs>
);

const fmtShare = (v: number) => `${Math.round(v * 100)}%`;

interface Segment extends PlanRevenue {
  end: number;
  growth: number;
  k: number;
  share: number;
  start: number;
}

const segmentsOf = (data: PlanRevenue[]): Segment[] => {
  const total = sum(data.map((d) => d.revenue));
  let start = 0;

  return data
    .toSorted((a, b) => b.revenue - a.revenue)
    .map((d, k) => {
      const share = d.revenue / total;

      const seg = {
        ...d,
        end: start + share,
        growth: d.revenue / d.prior - 1,
        k,
        share,
        start,
      };

      start += share;

      return seg;
    });
};

interface Layout {
  barH: number;
  /** The bar's foot. */
  base: number;
  /** The growth columns' baseline. */
  floor: number;
  height: number;
  x: (f: number) => number;
}

const layoutOf = (width: number): Layout => {
  const x1 = width - 1;
  const barH = clamp(Math.round(width / 16), 28, 40);
  const base = BAR_Y + barH;
  const height = clamp(Math.round(width * 0.82), 380, 470);

  return {
    barH,
    base,
    floor: height - NOTE_ROOM,
    height,
    x: (f) => f * x1,
  };
};

/** Which tick (0–100) belongs to which good: the one its first percent falls in. */
const ticksOf = (seg: Segment, last: boolean) =>
  Array.from({ length: 101 }, (_, i) => i).filter((i) => {
    const at = (Math.min(i, 99) + 0.5) / 100;

    return at >= seg.start && (last || at < seg.end);
  });

interface GrowthProps {
  /** How far the good's label block is dropped. */
  drop: number;
  /** Room the dropped blocks add over the columns. */
  head: number;
  fill: string;
  gMax: number;
  lay: Layout;
  left: number;
  outline: string;
  seg: Segment;
  tone: string;
  width: number;
}

/**
 * The good's rise on 2014 as a slim engraved column standing on a shared
 * baseline, hung from the good's edge by a fine plumb line.
 */
const GrowthColumn = ({
  drop,
  head,
  fill,
  gMax,
  lay,
  left,
  outline,
  seg,
  tone,
  width,
}: GrowthProps) => {
  const rise = fmtSignedPct(seg.growth * 100);
  const flip = left + sansWidth(rise, 13) > width;
  const top = lay.base + COL_TOP + head;

  const h =
    seg.growth > 0
      ? Math.max(1, Math.round(((lay.floor - top) * seg.growth) / gMax))
      : 0;

  const y = lay.floor - h;

  return (
    <>
      <VRule
        className="grow-y from-top"
        kind="rule"
        style={stagger(seg.k + 4)}
        x={left}
        y0={lay.base + MONEY_Y + 10 + drop}
        y1={y - VALUE_ROOM}
      />
      <Label
        anchor={flip ? "end" : "start"}
        className={tone}
        order={seg.k + 6}
        voice="value"
        x={flip ? width : left}
        y={y - 7}
      >
        {rise}
      </Label>
      {h > 0 && (
        <EngravedRect
          className={`grow-y ${outline}`}
          fill={fill}
          height={h + 1}
          style={stagger(seg.k + 4, "series")}
          whole={
            seg.k >= 3 ? { clear: 1, pitch: TEXTURE_PITCH.screen } : undefined
          }
          width={COL_W}
          x={left}
          y={y}
        />
      )}
    </>
  );
};

interface SegmentProps {
  dim: boolean;
  drop: number;
  format: (v: number) => string;
  head: number;
  /** The pattern fill for the good's stretch of the bar. */
  fill: string;
  gMax: number;
  lay: Layout;
  onEnter: () => void;
  seg: Segment;
  ticks: number[];
  width: number;
}

/** The widest line of a good's label block. */
const blockWidth = (seg: Segment, format: (v: number) => string) =>
  Math.max(
    sansWidth(seg.plan, 11),
    sansWidth(fmtShare(seg.share), 11),
    sansWidth(format(seg.revenue), 11)
  );

/** Each block's drop: a block too close to the one before takes the second height. */
const dropsOf = (
  segments: Segment[],
  lay: Layout,
  width: number,
  format: (v: number) => string
) => {
  let end = -Infinity;

  return segments.map((seg) => {
    const left = Math.round(lay.x(seg.start)) + (seg.k === 0 ? 0 : 2);
    const w = blockWidth(seg, format);
    const from = left + w > width ? width - w : left;

    if (from - end < BLOCK_GAP) {
      end = -Infinity;

      return DROP;
    }

    end = from + w;

    return 0;
  });
};

/**
 * One good: its run of ruler ticks, its stretch of the bar, a dimension tick
 * down to its name, share and price, and its rise on 2014.
 */
const SegmentMarks = ({
  dim,
  drop,
  format,
  head,
  fill,
  gMax,
  lay,
  onEnter,
  seg,
  ticks,
  width,
}: SegmentProps) => {
  const { base, x } = lay;
  const hero = seg.k === 0;
  // Whole-pixel bar cell with a 2px paper gap after the good before it.
  const left = Math.round(x(seg.start)) + (hero ? 0 : 2);
  const tone = hero ? "" : "fill-muted";
  const outline = hero ? "stroke-ink" : "stroke-l5";

  // A narrow last segment would run its text past the plot: end it at the edge.
  const flip = left + blockWidth(seg, format) > width;
  const textX = flip ? width : left;
  const anchor = flip ? "end" : "start";

  return (
    <DimGroup dim={dim} onPointerEnter={onEnter}>
      <HitRect
        height={lay.height}
        width={Math.max(1, x(seg.end) - x(seg.start))}
        x={x(seg.start)}
        y={0}
      />
      {ticks.map((i) => (
        <Stem
          className={`grow-y from-top ${TONES[Math.min(seg.k, 3)]}`}
          key={i}
          style={stagger(i, "dense")}
          x={x(i / 100)}
          y0={RULE_Y}
          y1={RULE_Y + (i % 10 === 0 ? TICK.xl : TICK.lg)}
        />
      ))}
      <EngravedRect
        className={`grow-x ${outline}`}
        fill={fill}
        height={lay.barH}
        style={stagger(seg.k, "series")}
        whole={
          seg.k >= 3 ? { clear: 1, pitch: TEXTURE_PITCH.screen } : undefined
        }
        width={Math.max(2, Math.round(x(seg.end)) - left)}
        x={left}
        y={BAR_Y}
      />
      <Stem
        className={`grow-y from-top ${hero ? "stroke-ink" : "stroke-l4"}`}
        style={stagger(seg.k + 2)}
        x={left}
        y0={base + DIM_GAP}
        y1={base + DIM_GAP + TICK.xl + drop}
      />
      <g className="fade" style={stagger(seg.k + 4)}>
        <Label
          anchor={anchor}
          muted={!hero}
          voice="label"
          x={textX}
          y={base + NAME_Y + drop}
        >
          {seg.plan}
        </Label>
        <Label
          anchor={anchor}
          muted={!hero}
          voice="value"
          x={textX}
          y={base + SHARE_Y + drop}
        >
          {fmtShare(seg.share)}
        </Label>
        <Label
          anchor={anchor}
          muted
          voice="value"
          x={textX}
          y={base + MONEY_Y + drop}
        >
          {format(seg.revenue)}
        </Label>
      </g>
      <GrowthColumn
        drop={drop}
        head={head}
        fill={fill}
        gMax={gMax}
        lay={lay}
        left={left}
        outline={outline}
        seg={seg}
        tone={tone}
        width={width}
      />
    </DimGroup>
  );
};

/** The 0–100% ruler's labels and the rule its ticks hang from. */
const Scale = ({ x, x1 }: { x: (f: number) => number; x1: number }) => (
  <>
    {[0, 0.5, 1].map((f) => (
      <Label anchor={scaleAnchor(f)} key={f} voice="axis" x={x(f)} y={SCALE_Y}>
        {fmtShare(f)}
      </Label>
    ))}
    <HRule x0={0} x1={x1} y={RULE_Y - 1} />
  </>
);

interface RevenueByPlanProps {
  data: PlanRevenue[];
  /** How a price prints; a grouped number by default. */
  format?: (v: number) => string;
  /** What the earlier and the later price are called. */
  periods?: [string, string];
  /** The accessible name. */
  title?: string;
}

/**
 * O2 Revenue by plan. Prices as one 0–100% ruler over a slim engraved bar,
 * each good called out below like a dimension on a drawing: a fine tick down
 * to its name, share and price. Under that, each price's rise on the earlier
 * period. The dearest good is crosshatched in ink.
 */
export const RevenueByPlan = (props: RevenueByPlanProps) => {
  const segments = segmentsOf(props.data);
  const hover = useHover<number>();
  const tex = useTextureIds("revenue-by-plan");
  const gMax = Math.max(...segments.map((s) => s.growth));
  const format = props.format ?? fmtNumber;
  const [before, after] = props.periods ?? ["Before", "After"];

  const reading = segments
    .map(
      (s) =>
        `${s.plan} ${fmtShare(s.share)}, ${fmtSignedPct(s.growth * 100)} on ${before}`
    )
    .join("; ");

  const title =
    props.title ??
    `Shares of the total in ${after}, with the rise on ${before}: ${reading}`;

  return (
    <Plot>
      {(width) => {
        const lay = layoutOf(width);
        const drops = dropsOf(segments, lay, width, format);
        const head = Math.max(0, ...drops);
        const tipSeg = hover.key === null ? null : segments[hover.key];
        const floored = { ...lay, floor: lay.floor + head };
        const height = lay.height + head;

        return (
          <>
            <ChartSvg
              height={height}
              label={title}
              leave={hover.clear}
              width={width}
            >
              <Textures tex={tex} />
              <Scale x={lay.x} x1={width - 1} />
              <HRule x0={0} x1={width - 1} y={floored.floor} />
              <Label anchor="end" voice="axis" x={width} y={floored.floor + 16}>
                {`Rise on ${before}`}
              </Label>
              {segments.map((seg) => (
                <SegmentMarks
                  dim={hover.dim(seg.k)}
                  drop={drops[seg.k]}
                  fill={paint(tex(String(Math.min(seg.k, 3))))}
                  format={format}
                  gMax={gMax}
                  head={head}
                  key={seg.plan}
                  lay={{ ...floored, height }}
                  onEnter={hover.enter(seg.k)}
                  seg={seg}
                  ticks={ticksOf(seg, seg.k === segments.length - 1)}
                  width={width}
                />
              ))}
            </ChartSvg>
            {tipSeg === null ? null : (
              // Under the ruler and its names, in the gap between the columns.
              <Tooltip
                place="below"
                x={lay.x((tipSeg.start + tipSeg.end) / 2)}
                y={lay.base + MONEY_Y + head}
              >
                <b>{tipSeg.plan}</b>
                <span className="block">
                  {`${format(tipSeg.revenue)} · ${(tipSeg.share * 100).toFixed(1)}%`}
                </span>
                <span className="block">
                  {`${fmtSignedPct(tipSeg.growth * 100)} on ${before}`}
                </span>
              </Tooltip>
            )}
          </>
        );
      }}
    </Plot>
  );
};
