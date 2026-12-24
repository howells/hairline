import { scaleBand, scaleLinear } from "d3-scale";
import type { ScaleBand, ScaleLinear } from "d3-scale";

import { fmtMonth } from "../../lib/format";
import { phase } from "../axes";
import type { Margin } from "../axes";
import { Chart } from "../core";
import { useScrub } from "../hooks";
import type { Sync } from "../hooks";
import { MARK, OUTLINE, VALUE } from "../roles";
import { HRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { Hatch, Rules, Stipple } from "../texture";
import { TEXTURE_PITCH, paint, useTextureIds } from "../texture-ids";
import { sansWidth, stagger } from "../util";
import { ValueGrid } from "../value-grid";
import { Key } from "./key";
import type { KeyItem } from "./key";
import { MonthAxis } from "./month-axis";
import { labelledTicks, monthTickIndices } from "./month-ticks";
import { RIGHT_GUTTER, gridEnd, sideMargins } from "./time-frame";
import type { YAxis } from "./time-frame";

type Phase = "past" | "active" | "future";

/**
 * What a bar segment shows. The first series is solid up to the cursor, ink
 * at it, and hatched after; the second is always stippled, the third finely
 * ruled and the fourth ruled upright, so stacked segments read by grammar. Signed bars hatch their
 * gains and stipple their losses. The part over a plan is told by texture,
 * not colour: a dense falling hatch in ink inside an ink rule, the same before
 * and after the cursor.
 */
type Grammar = "s1" | "s2" | "s3" | "s4" | "over" | "gain" | "loss";

interface Paint {
  className: string;
  fill: string | undefined;
  /** Textured: drawn on paper inside a 1px rule of this class; null when solid. */
  outline: string | null;
}

const solid = (className: string): Paint => ({
  className,
  fill: undefined,
  outline: null,
});

/** The overflow's rule: ink, so the engraved excess reads as one shape. */
const OVER_OUTLINE = "fill-none stroke-ink shape-crisp";

const engraved = (tex: (name: string) => string, name: string): Paint => ({
  className: "",
  fill: paint(tex(name)),
  outline: name === "over" ? OVER_OUTLINE : OUTLINE,
});

const SOLID: Partial<Record<Grammar, Record<Phase, string | null>>> = {
  gain: { active: "fill-hero", future: null, past: null },
  loss: { active: "fill-hero", future: null, past: null },
  s1: { active: "fill-hero", future: null, past: "fill-l2" },
};

/**
 * Bars too thin to carry an engraving (a sparkline on a phone) fall back to
 * one solid tone per grammar, so they read as bars rather than as noise.
 */
const THIN: Record<Grammar, Record<Phase, string>> = {
  gain: { active: "fill-hero", future: "fill-l3", past: "fill-l3" },
  loss: { active: "fill-hero", future: "fill-l5", past: "fill-l5" },
  over: { active: "fill-hero", future: "fill-hero", past: "fill-hero" },
  s1: { active: "fill-hero", future: "fill-l4", past: "fill-l2" },
  s2: { active: "fill-l3", future: "fill-l3", past: "fill-l3" },
  s3: { active: "fill-l4", future: "fill-l4", past: "fill-l4" },
  s4: { active: "fill-l5", future: "fill-l5", past: "fill-l5" },
};

/** Narrower than this, px, a lone bar's engraving breaks up. */
const MIN_ENGRAVED = 5;

/** Stacked bars turn solid sooner: thin segments of engraving read as stripes. */
const MIN_STACKED = 9;

const segmentPaint = (
  grammar: Grammar,
  when: Phase,
  frame: Pick<Frame, "tex" | "thin">
): Paint => {
  if (frame.thin) {
    return solid(THIN[grammar][when]);
  }

  const tone = SOLID[grammar]?.[when] ?? null;

  return tone === null ? engraved(frame.tex, grammar) : solid(tone);
};

/** The engravings, one per grammar, all on paper. */
const BarPatterns = (props: { tex: (name: string) => string }) => {
  const { tex } = props;

  return (
    <defs>
      <Hatch id={tex("s1")} tone="fill-l3" />
      <Stipple id={tex("s2")} tone="fill-l3" />
      <Rules id={tex("s3")} tone="fill-l4" />
      <Rules angle="upright" id={tex("s4")} tone="fill-l4" />
      <Hatch angle="falling" id={tex("over")} tone="fill-hero" />
      <Hatch id={tex("gain")} tone="fill-l2" />
      <Stipple id={tex("loss")} pitch={TEXTURE_PITCH.dense} tone="fill-l2" />
    </defs>
  );
};

/** A key swatch for each series, as its resting bars are drawn. */
const keySwatch = (
  tone: Stack["tone"],
  tex: (name: string) => string,
  thin: boolean
): Pick<KeyItem, "fill" | "tone"> => {
  if (tone === "s1") {
    return { tone: "fill-l2" };
  }

  return thin ? { tone: THIN[tone].past } : { fill: paint(tex(tone)) };
};

export interface Stack {
  values: (number | null)[];
  tone: "s1" | "s2" | "s3" | "s4";
  label?: string;
}

interface Plan {
  value: number;
  /** The target's name, printed over its value past the end of its line. */
  label?: string;
}

type Readout = "legend" | "value" | "none";

interface MonthlyBarsProps {
  stacks: Stack[];
  height: number;
  /** Resting cursor; null leaves every bar in the "past" tone. */
  rest: number | null;
  y: YAxis;
  format: (v: number) => string;
  margin?: Partial<Margin>;
  /** Single stack: the part above this value is engraved in ink. */
  plan?: Plan;
  /** Signed values around a zero rule: gains hatched, losses stippled. */
  diverging?: boolean;
  readout?: Readout;
  /** Sparkline mode: no axes, one baseline; the caller prints the title. */
  compact?: boolean;
  sync?: Sync;
  label: string;
  /** One bar per month, first of the month in UTC. */
  months: Date[];
}

/** Plot geometry shared by every layer of one render. */
interface Frame {
  months: Date[];
  width: number;
  height: number;
  m: Margin;
  plotBottom: number;
  x: ScaleBand<number>;
  y: ScaleLinear<number, number>;
  center: (i: number) => number;
  /** Pattern id for a named engraving. */
  tex: (name: string) => string;
  /** Bars too thin to engrave: solid tones instead. */
  thin: boolean;
}

/** A bar's left edge and width on whole pixels, so its hatch sits on the grid. */
const barX = (frame: Frame, i: number) => ({
  width: Math.round(frame.x.bandwidth()),
  x: Math.round(frame.x(i) ?? 0),
});

const monthKey = (months: Date[], i: number) => months[i].toISOString();

/** Clear space kept past the plan's line before its name, px. */
const PLAN_GAP = 6;

/** The right margin that holds the plan's name, clear of the bars. */
const planRoom = (plan: Plan) =>
  Math.max(RIGHT_GUTTER, Math.ceil(sansWidth(plan.label ?? "", 11)) + PLAN_GAP);

const plotMargin = (props: MonthlyBarsProps, readout: Readout): Margin => {
  if (props.compact === true) {
    return { bottom: 4, left: 2, right: 2, top: 4, ...props.margin };
  }

  const top = props.y.side === "right" ? 18 : 8;
  const sides = sideMargins(props.y, 12, 2);
  const right = props.plan === undefined ? sides.right : planRoom(props.plan);

  return {
    bottom: 30,
    ...sides,
    right,
    top: readout === "value" ? 36 : top,
    ...props.margin,
  };
};

/** The key over the plot: the cursor's month, then each series' value in it. */
const Legend = (props: {
  chart: MonthlyBarsProps;
  index: number;
  tex: (name: string) => string;
  thin: boolean;
}) => (
  <Key
    className="mb-3"
    date={fmtMonth(props.chart.months[props.index])}
    items={props.chart.stacks.map((s) => ({
      ...keySwatch(s.tone, props.tex, props.thin),
      label: s.label,
      value: props.chart.format(s.values[props.index] ?? 0),
    }))}
  />
);

/** One segment: its fill, and the 1px rule around it when it is engraved. */
const SegmentRect = (props: {
  paint: Paint;
  x: number;
  width: number;
  top: number;
  bottom: number;
}) => {
  const { bottom, top, width, x } = props;
  const height = Math.max(0, bottom - top);

  return (
    <>
      <rect
        className={`${MARK} ${props.paint.className}`}
        fill={props.paint.fill}
        x={x}
        y={top}
        width={width}
        height={height}
      />
      {props.paint.outline !== null && height >= 2 && width >= 2 && (
        <rect
          className={props.paint.outline}
          x={x + 0.5}
          y={top + 0.5}
          width={width - 1}
          height={height - 1}
        />
      )}
    </>
  );
};

/** One signed bar hanging from the zero rule: gains hatched, losses stippled. */
const DivergingBar = (props: {
  frame: Frame;
  i: number;
  tone: Phase;
  value: number;
}) => {
  const { frame, i, tone, value } = props;
  const y0 = Math.round(frame.y(0));
  const yv = Math.round(frame.y(value));
  const neg = value < 0;

  return (
    <g className={`grow-y ${neg ? "from-top" : ""}`} style={stagger(i)}>
      <SegmentRect
        paint={segmentPaint(neg ? "loss" : "gain", tone, frame)}
        {...barX(frame, i)}
        top={Math.min(y0, yv)}
        bottom={Math.max(y0, yv)}
      />
    </g>
  );
};

interface Segment {
  id: string;
  grammar: Grammar;
  top: number;
  bottom: number;
}

/** The stacked segments of one month, splitting off any part over plan. */
const segmentsFor = (props: MonthlyBarsProps, frame: Frame, i: number) => {
  const plan = props.plan?.value;
  let acc = 0;

  return props.stacks.flatMap((s): Segment[] => {
    const from = acc;
    acc += s.values[i] ?? 0;
    const id = `${monthKey(frame.months, i)}-${s.tone}`;

    if (plan !== undefined && acc > plan) {
      return [
        { bottom: from, grammar: s.tone, id, top: plan },
        { bottom: plan, grammar: "over", id: `${id}-over`, top: acc },
      ];
    }

    return [{ bottom: from, grammar: s.tone, id, top: acc }];
  });
};

/** The least height an overflow cap is drawn at, px, so a sliver still shows. */
const MIN_OVER = 3;

/** A cap smaller than this either way, px, can't carry its hatch. */
const MIN_HATCH = 8;

/**
 * The part over the plan: solid ink at the cursor and on a sliver; elsewhere
 * hatched, or on a bar too narrow to hatch, hollow inside its ink rule.
 */
const overPaint = (
  frame: Frame,
  tone: Phase,
  width: number,
  height: number
): Paint => {
  if (tone === "active" || height < MIN_HATCH) {
    return solid("fill-hero");
  }

  return width < MIN_HATCH
    ? { className: "fill-paper", fill: undefined, outline: OVER_OUTLINE }
    : segmentPaint("over", tone, frame);
};

/**
 * A segment's whole-pixel edges and paint. An overflow cap is never shorter
 * than MIN_OVER.
 */
const placeSegment = (
  seg: Segment,
  k: number,
  frame: Frame,
  tone: Phase,
  width: number
) => {
  // A 1px paper gap above each lower segment.
  const bottom = Math.round(frame.y(seg.bottom)) - (k > 0 ? 1 : 0);
  const top = Math.round(frame.y(seg.top));

  if (seg.grammar !== "over") {
    return { bottom, paint: segmentPaint(seg.grammar, tone, frame), top };
  }

  const capTop = Math.min(top, bottom - MIN_OVER);

  return {
    bottom,
    paint: overPaint(frame, tone, width, bottom - capTop),
    top: capTop,
  };
};

const StackedBar = (props: {
  chart: MonthlyBarsProps;
  frame: Frame;
  i: number;
  tone: Phase;
}) => {
  const { frame, i } = props;
  const x = barX(frame, i);

  return (
    <g className="grow-y" style={stagger(i, "fine")}>
      {segmentsFor(props.chart, frame, i).map((seg, k) => (
        <SegmentRect
          key={seg.id}
          {...x}
          {...placeSegment(seg, k, frame, props.tone, x.width)}
        />
      ))}
    </g>
  );
};

/** A stacked column at the cursor is ruled round in ink, top to base. */
const ColumnMark = (props: {
  chart: MonthlyBarsProps;
  frame: Frame;
  i: number;
}) => {
  const { chart, frame, i } = props;
  const total = chart.stacks.reduce((sum, s) => sum + (s.values[i] ?? 0), 0);
  const { width, x } = barX(frame, i);
  const top = Math.round(frame.y(total));

  return (
    <rect
      className="shape-crisp stroke-ink fill-none"
      height={Math.max(0, Math.round(frame.y(0)) - top - 1)}
      width={width - 1}
      x={x + 0.5}
      y={top + 0.5}
    />
  );
};

const Bars = (props: {
  chart: MonthlyBarsProps;
  frame: Frame;
  cursor: number;
}) => {
  const { chart, cursor, frame } = props;

  return frame.months.map((month, i) => {
    const tone = phase(i, cursor);

    if (chart.diverging === true) {
      const v = chart.stacks[0].values[i];

      if (v === null) {
        return null;
      }

      return (
        <DivergingBar
          key={month.toISOString()}
          frame={frame}
          i={i}
          tone={tone}
          value={v}
        />
      );
    }

    return (
      <StackedBar
        key={month.toISOString()}
        chart={chart}
        frame={frame}
        i={i}
        tone={tone}
      />
    );
  });
};

/**
 * The plan as a target line across the plot, its name and value in the margin
 * past the line's end.
 */
const PlanRule = (props: {
  plan: Plan;
  format: (v: number) => string;
  frame: Frame;
  /** A sparkline: the line alone, to the plot's end. */
  compact: boolean;
}) => {
  const { m, width, y } = props.frame;
  const { label, value } = props.plan;
  const at = Math.round(y(value));
  const x = width - m.right + PLAN_GAP;

  const rule = <HRule kind="target" x0={m.left} x1={width - m.right} y={at} />;

  if (props.compact) {
    return <g className="fade">{rule}</g>;
  }

  return (
    <g className="fade">
      {rule}
      {label === undefined ? null : (
        <Label voice="axis" x={x} y={at - 3}>
          {label}
        </Label>
      )}
      <Label dy="0.71em" voice="value" x={x} y={at + 3}>
        {props.format(value)}
      </Label>
    </g>
  );
};

const Axes = (props: { frame: Frame; ticks: number[] }) => {
  const { frame } = props;

  return (
    <MonthAxis
      ticks={labelledTicks(props.ticks, (i) => frame.months[i], frame.center)}
      y={frame.plotBottom + 14}
      width={frame.width}
    />
  );
};

/** Clear space between a bar's end and its value, px. */
const VALUE_LIFT = 6;

/** The date's line above (or below) the value's, px. */
const LINE_STEP = 13;

/**
 * The total (or signed value) at the cursor, just past its bar's end: over a
 * gain, under a loss. The month stands on the line beyond it.
 */
const ValueReadout = (props: {
  chart: MonthlyBarsProps;
  frame: Frame;
  index: number;
}) => {
  const { chart, frame, index } = props;
  const values = chart.stacks.map((s) => s.values[index]);

  const value = values.every((v) => v === null)
    ? null
    : values.reduce<number>((sum, v) => sum + (v ?? 0), 0);

  const below = value !== null && value < 0;
  const end = Math.round(frame.y(value ?? 0));
  const y = below ? end + VALUE_LIFT : end - VALUE_LIFT;
  const step = below ? LINE_STEP : -LINE_STEP;
  const dy = below ? "0.71em" : undefined;
  const date = fmtMonth(frame.months[index]);
  const name = chart.stacks[0].label ?? "";
  const text = value === null ? "" : chart.format(value);

  const half =
    Math.max(sansWidth(`${name} ${text}`, 11), sansWidth(date, 11)) / 2;

  const x = Math.min(frame.width - half, Math.max(half, frame.center(index)));

  return (
    <g>
      {value !== null && (
        <Label anchor="middle" dy={dy} voice="axis" x={x} y={y}>
          {name === "" ? "" : `${name} `}
          <tspan className={VALUE}>{text}</tspan>
        </Label>
      )}
      <Label
        anchor="middle"
        dy={dy}
        voice="axis"
        x={x}
        y={value === null ? y : y + step}
      >
        {date}
      </Label>
    </g>
  );
};

type Scrub = ReturnType<typeof useScrub>;

const makeFrame = (
  chart: MonthlyBarsProps,
  readout: Readout,
  tex: (name: string) => string,
  width: number
): Frame => {
  const m = plotMargin(chart, readout);
  const h = chart.height;
  const { months } = chart;
  const stacked = chart.stacks.length > 1;

  const x = scaleBand<number>()
    .domain(months.map((_, i) => i))
    .range([m.left, width - m.right])
    .paddingInner(chart.compact === true ? 0.3 : 0.38)
    .paddingOuter(0.2);

  return {
    center: (i: number) => (x(i) ?? 0) + x.bandwidth() / 2,
    height: h,
    m,
    months,
    plotBottom: h - m.bottom,
    tex,
    thin: x.bandwidth() < (stacked ? MIN_STACKED : MIN_ENGRAVED),
    width,
    x,
    y: scaleLinear()
      .domain(chart.y.domain)
      .range([h - m.bottom, m.top]),
  };
};

const MonthlyBarsPlot = (props: {
  chart: MonthlyBarsProps;
  cursor: number;
  tex: (name: string) => string;
  readout: Readout;
  scrub: Scrub;
  width: number;
}) => {
  const { chart, cursor, readout, scrub, width } = props;
  const frame = makeFrame(chart, readout, props.tex, width);
  const { center, m, months } = frame;
  const positions = months.map((_, i) => center(i));
  const ticks = monthTickIndices(months);
  const compact = chart.compact === true;
  // Rules reach a little left of the first bar, unless the scale sits right.
  const ruleX0 = m.left - (compact || chart.y.side === "right" ? 0 : 4);
  const ruleX1 = gridEnd(chart.y, width, m.right);
  const marked = !compact && chart.stacks.length > 1 && cursor !== Infinity;
  const diverging = chart.diverging === true;
  // The baseline: zero for signed bars, else the bottom of the scale.
  const baseY = frame.y(diverging ? 0 : chart.y.domain[0]);
  // Signed bars rule every tick, the bottom one too; the zero rule covers its own.
  const floor = diverging ? frame.plotBottom + 2 : frame.plotBottom;

  return (
    <ChartSvg
      height={chart.height}
      label={chart.label}
      width={width}
      {...scrub.bind(positions, { height: chart.height, width })}
    >
      <BarPatterns tex={props.tex} />
      {!compact && (
        <ValueGrid
          floor={floor}
          format={chart.y.format ?? String}
          labelFloor
          side={chart.y.side}
          ticks={chart.y.ticks ?? []}
          x0={ruleX0}
          x1={ruleX1}
          y={frame.y}
        />
      )}
      <Bars chart={chart} frame={frame} cursor={cursor} />
      {marked && <ColumnMark chart={chart} frame={frame} i={scrub.index} />}
      {chart.plan !== undefined && (
        <PlanRule
          plan={chart.plan}
          format={chart.format}
          frame={frame}
          compact={compact}
        />
      )}
      <HRule x0={ruleX0} x1={ruleX1} y={baseY} />
      {!compact && <Axes frame={frame} ticks={ticks} />}
      {readout === "value" && cursor !== Infinity && (
        <ValueReadout chart={chart} frame={frame} index={scrub.index} />
      )}
    </ChartSvg>
  );
};

/** Monthly bars, single or stacked, with a scrub cursor splitting past from future. */
export const MonthlyBars = (props: MonthlyBarsProps) => {
  const tex = useTextureIds("mb");
  const scrub = useScrub(props.rest ?? 0, props.months, props.sync);

  const cursor =
    props.rest === null && !scrub.isHovering ? Infinity : scrub.index;

  const readout = props.readout ?? "none";
  const legend = readout === "legend" && props.compact !== true;

  return (
    <Chart>
      {(width) => (
        <>
          {legend && (
            <Legend
              chart={props}
              index={scrub.index}
              tex={tex}
              thin={makeFrame(props, readout, tex, width).thin}
            />
          )}
          <MonthlyBarsPlot
            chart={props}
            cursor={cursor}
            tex={tex}
            readout={readout}
            scrub={scrub}
            width={width}
          />
        </>
      )}
    </Chart>
  );
};
