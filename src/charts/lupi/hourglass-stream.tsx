import { fmtInt } from "../../lib/format";
import type { NoteProps } from "../../schema/options";
import { crisp } from "../axes";
import { Plot, Tooltip } from "../core";
import { FlowGradient } from "../flow";
import { useHover, useSvgId } from "../hooks";
import { DimGroup, HitRect, TipText } from "../hover";
import { PlotNote } from "../plot-note";
import { flowClass } from "../roles";
import { HRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { TEXTURE_PITCH, paint } from "../texture-ids";
import { noteSpace, sansWidth, stagger, wrapWords } from "../util";
import type { StageDatum } from "./hourglass-stream.data";
import { vCurve } from "./util-b";

interface HourglassStreamProps extends NoteProps {
  data: StageDatum[];
  height?: number;
  format?: (v: number) => string;
  /** Index of the stage drawn in the hero colour. Defaults to the last. */
  highlight?: number;
  /** Heads the shares, and says their basis in the tip: "Of the band before". */
  shareLabel?: string;
  /** The drawing's accessible title. */
  title?: string;
}

interface Bar {
  id: string;
  x: number;
}

interface Strip {
  x0: number;
  w: number;
  bars: Bar[];
}

interface Thread {
  id: string;
  step: number;
  k: number;
  d: string;
}

/** Distance between neighbouring bars in every strip: the hatch pitch. */
const PITCH = TEXTURE_PITCH.hatch;

/**
 * A stage's barcode: one 1px bar per handful of payments, all strips on the
 * same even pitch and centred on one axis, so widths compare directly.
 */
const stripFor = (
  d: StageDatum,
  max: number,
  cx: number,
  maxBars: number
): Strip => {
  const n = Math.max(3, Math.round((d.value / max) * maxBars));
  const w = n * PITCH;
  const x0 = Math.round(cx - w / 2);

  const bars = Array.from({ length: n }, (_, k) => ({
    id: `${d.label}-${k}`,
    x: crisp(x0 + PITCH * k + PITCH / 2),
  }));

  return { bars, w, x0 };
};

/**
 * Threads carry payments from each strip down to the next: one from every
 * other bar of the lower strip, rising from the evenly matching bar above,
 * so each step is a smooth, ordered fan rather than a tangle.
 */
const threadsFor = (
  strips: Strip[],
  yOf: (i: number) => number,
  h: number
): Thread[] =>
  strips.slice(1).flatMap((dn, j) => {
    const up = strips[j];
    const picks = dn.bars.filter((_, k) => k % 2 === 0);

    return picks.map((bar, k) => {
      const share = (bar.x - dn.x0) / dn.w;

      const at = Math.min(
        up.bars.length - 1,
        Math.floor(share * up.bars.length)
      );

      const xa = up.bars[at]?.x ?? up.x0;

      return {
        d: vCurve(xa, yOf(j) + h / 2, bar.x, yOf(j + 1) - h / 2, 0.55),
        id: `thread-${j}-${k}`,
        k,
        step: j,
      };
    });
  });

interface StageProps {
  stage: StageDatum;
  strip: Strip;
  index: number;
  y: number;
  h: number;
  labelX: number;
  hero: boolean;
  format: (v: number) => string;
}

const StageRow = ({
  stage,
  strip,
  index,
  y,
  h,
  labelX,
  hero,
  format,
}: StageProps) => (
  <>
    <HitRect
      x={strip.x0 - 6}
      y={y - h / 2 - 6}
      width={labelX + 100 - strip.x0}
      height={h + 12}
    />
    {strip.bars.map((b, k) => (
      <line
        key={b.id}
        className={`grow-y shape-crisp ${hero ? "stroke-hero" : "stroke-l3"}`}
        style={stagger(index * 6 + k * 0.08, "mark")}
        x1={b.x}
        x2={b.x}
        y1={Math.round(y + h / 2)}
        y2={Math.round(y - h / 2)}
        strokeWidth={1}
      />
    ))}
    {labelX - 10 - (strip.x0 + strip.w + 14) < 16 ? null : (
      // The leader to the label, dropped when it would be only a stub.
      <HRule
        className="fade"
        kind="rule"
        style={stagger(index, "series")}
        x0={strip.x0 + strip.w + 14}
        x1={labelX - 10}
        y={y}
      />
    )}
    <Label order={index} tier="series" voice="label" x={labelX} y={y - 4}>
      {stage.label}
    </Label>
    <Label order={index} tier="series" voice="value" x={labelX} y={y + 13}>
      {format(stage.value)}
    </Label>
  </>
);

/** A stage's share of the one before it, as a whole per cent. */
const shareOf = (data: StageDatum[], i: number) =>
  `${Math.round(((data[i]?.value ?? 0) / (data[i - 1]?.value ?? 1)) * 100)}%`;

/** A stage's tip, in the gutter beside its strip, clear of the threads. */
const StageTip = (props: {
  at: number;
  data: StageDatum[];
  format: (v: number) => string;
  shareLabel: string;
  strip: Strip | undefined;
  x: number;
  y: number;
}) => {
  const stage = props.data[props.at];

  if (stage === undefined) {
    return null;
  }

  return (
    <Tooltip
      clear={(props.strip?.w ?? 0) / 2 + 16}
      place="beside"
      x={props.x}
      y={props.y}
    >
      <TipText
        facts={[
          props.format(stage.value),
          ...(props.at > 0
            ? [
                `${shareOf(props.data, props.at)} ${props.shareLabel.toLowerCase()}`,
              ]
            : []),
        ]}
        lead={stage.label}
      />
    </Tooltip>
  );
};

interface StepProps {
  data: StageDatum[];
  /** The shares' column heading, wrapped to the margin. */
  heading: string[];
  left: number;
  strips: Strip[];
  yOf: (i: number) => number;
}

/**
 * The share that gets through each step, level with the step's fan, and a
 * leader from it to the fan's outermost thread (which crosses the step's
 * middle halfway between the two strips' first bars), mirroring the stage
 * leaders on the right.
 */
const StepShares = ({ data, heading, left, strips, yOf }: StepProps) => (
  <g>
    {heading.map((line, k) => (
      <Label key={line} voice="axis" x={left} y={yOf(0) - 2 + k * 14}>
        {line}
      </Label>
    ))}
    {data.slice(1).map((d, j) => {
      const y = (yOf(j) + yOf(j + 1)) / 2;
      const share = shareOf(data, j + 1);
      const from = left + sansWidth(share, 11) + 10;

      const fan =
        ((strips[j]?.bars[0]?.x ?? 0) + (strips[j + 1]?.bars[0]?.x ?? 0)) / 2;

      return (
        <g
          key={`share-${d.label}`}
          className="fade"
          style={stagger(j + 3, "series")}
        >
          <Label middle voice="value" x={left} y={y}>
            {share}
          </Label>
          {fan - 10 - from < 16 ? null : (
            <HRule
              kind="rule"
              x0={Math.round(from)}
              x1={Math.round(fan - 10)}
              y={y}
            />
          )}
        </g>
      );
    })}
  </g>
);

/** One gradient for each step: dark at the strip above, fading into the one below. */
const StepGradients = (props: {
  data: StageDatum[];
  flow: string;
  h: number;
  yOf: (i: number) => number;
}) => (
  <defs>
    {props.data.slice(1).map((d, k) => (
      <FlowGradient
        id={`${props.flow}-${k}`}
        key={`step-${d.label}`}
        start={{ x: 0, y: props.yOf(k) + props.h / 2 }}
        end={{ x: 0, y: props.yOf(k + 1) - props.h / 2 }}
      />
    ))}
  </defs>
);

/**
 * L13 Library earnings. A funnel poured top to bottom: each stage is a
 * barcode strip of evenly pitched bars whose width is the count at that
 * stage, ordered fans of hairline threads pour from one strip to the next,
 * each a gradient of the ink, dark at the strip above and fading into the one
 * below, the hero's (or the hovered stage's) steps in full and the rest
 * pale, and the share that gets through each step sits in the left margin, its
 * leader running into that step's fan.
 */
export const HourglassStream = (props: HourglassStreamProps) => {
  const { data } = props;
  const height = props.height ?? 470;
  const format = props.format ?? fmtInt;
  const hover = useHover<number>();
  const flow = useSvgId("flow");
  const shareLabel = props.shareLabel ?? "Of the stage before";
  const max = Math.max(...data.map((d) => d.value));

  return (
    <Plot>
      {(width) => {
        const narrow = width < 460;
        const blockW = Math.min(width, 640);
        const left = (width - blockW) / 2;

        // The stage names and figures end at the block's edge.
        const labelW = Math.max(
          ...data.flatMap((d) => [
            sansWidth(d.label, 11),
            sansWidth(format(d.value), 11),
          ])
        );

        const labelX = left + blockW - labelW;
        const a0 = left + (narrow ? 60 : 96);
        const a1 = labelX - (narrow ? 16 : 30);
        const cx = (a0 + a1) / 2;
        const noteW = width - 16 - 2 * Math.abs(cx - width / 2);
        const h = narrow ? 20 : 28;
        const top = h / 2 + 4;

        const pitch =
          data.length > 1
            ? (height -
                top -
                h / 2 -
                12 -
                noteSpace(props.unitNote, noteW, 24)) /
              (data.length - 1)
            : 0;

        const yOf = (i: number) => top + pitch * i;

        const strips = data.map((d) =>
          stripFor(d, max, cx, Math.floor((a1 - a0) / PITCH))
        );

        // The stage whose steps lead: the hovered one, else the hero.
        const heroAt = props.highlight ?? data.length - 1;
        const active = hover.key ?? heroAt;

        // Within the margin left of the widest strip.
        const heading = wrapWords(shareLabel, a0 - left - 6, (t) =>
          sansWidth(t, 10.4)
        );

        return (
          <div className="relative">
            <ChartSvg
              height={height}
              label={`${data.length} stages: ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}`}
              leave={hover.clear}
              title={props.title ?? "Funnel of stages"}
              width={width}
            >
              <StepGradients data={data} flow={flow} h={h} yOf={yOf} />
              <g className="fill-none">
                {threadsFor(strips, yOf, h).map((t) => (
                  <path
                    key={t.id}
                    className={`draw ${flowClass(t.step === active || t.step + 1 === active)}`}
                    pathLength={1}
                    stroke={paint(`${flow}-${t.step}`)}
                    style={stagger(t.step * 10 + (t.k % 10), "fine")}
                    d={t.d}
                    strokeWidth={1}
                  />
                ))}
              </g>
              <StepShares
                data={data}
                heading={heading}
                left={left}
                strips={strips}
                yOf={yOf}
              />
              {data.map((d, i) => (
                <DimGroup
                  key={d.label}
                  dim={hover.dim(i)}
                  onPointerEnter={hover.enter(i)}
                >
                  <StageRow
                    stage={d}
                    strip={strips[i]}
                    index={i}
                    y={yOf(i)}
                    h={h}
                    labelX={labelX}
                    hero={heroAt === i}
                    format={format}
                  />
                </DimGroup>
              ))}
              <PlotNote
                text={props.unitNote}
                width={noteW}
                x={cx}
                y={height - 6}
              />
            </ChartSvg>
            {hover.key !== null && (
              <StageTip
                at={hover.key}
                data={data}
                format={format}
                shareLabel={shareLabel}
                strip={strips[hover.key]}
                x={cx}
                y={yOf(hover.key)}
              />
            )}
          </div>
        );
      }}
    </Plot>
  );
};
