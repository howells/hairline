import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { DimGroup, HitPath, TipText } from "../hover";
import { Dot, Ring } from "../markers";
import { DOT, RING_STEP } from "../marks";
import { FootNote } from "../plot-note";
import { ChartSvg } from "../svg";
import { DotRing } from "../texture";
import { noteSpace, sansWidth, stagger } from "../util";
import type { ShareDatum } from "./hundred-field.data";
import { CUT_FROM, SIZES, SMALL_HEAD, sunflower } from "./seed-head";
import type { Glyph, Head, Seed, Wedge } from "./seed-head";

interface HundredFieldProps extends NoteProps {
  data: ShareDatum[];
  height?: number;
  /** What one seed stands for, used in the tooltip ("donors"). */
  unit?: string;
  /** The drawing's accessible title. */
  title?: string;
  /** Group drawn in the hero colour. Defaults to the largest. */
  highlight?: string;
}

/** Room for a rim label above or below the head: the name over its count. */
const LABEL_H = 30;

const SeedMark = (props: { glyph: Glyph; seed: Seed; small: boolean }) => {
  const { glyph, seed } = props;
  const size = SIZES[props.small ? "small" : "large"][glyph];
  const style = stagger(seed.k, "dense");

  if (glyph === "cross") {
    // Arms one pixel longer than the dot of the same size, on whole pixels.
    const s = DOT[size] + 1;
    const x = seed.x - 0.5;
    const y = seed.y - 0.5;

    return (
      <g style={style} className="pop fill-l3">
        <rect height={1} width={s * 2 + 1} x={x - s} y={y} />
        <rect height={s * 2 + 1} width={1} x={x} y={y - s} />
      </g>
    );
  }

  if (glyph === "ring") {
    return (
      <Ring
        style={style}
        className="pop stroke-l2"
        cx={seed.x}
        cy={seed.y}
        size={size}
      />
    );
  }

  return (
    <Dot
      style={style}
      className={`pop ${glyph === "seed" ? "fill-hero" : "fill-l3"}`}
      cx={seed.x}
      cy={seed.y}
      size={size}
    />
  );
};

const polar = (head: Head, r: number, a: number) => ({
  x: head.cx + r * Math.sin(a),
  y: head.cy - r * Math.cos(a),
});

/** The wedge's slice from the heart to the labels: its hover target. */
const slicePath = (head: Head, w: Wedge, r: number) => {
  const p = polar(head, r, w.from);
  const q = polar(head, r, w.to);
  const large = w.to - w.from > Math.PI ? 1 : 0;

  return `M${head.cx},${head.cy}L${p.x},${p.y}A${r},${r} 0 ${large} 1 ${q.x},${q.y}Z`;
};

/** Where a wedge's name and count sit, just past the rim. */
const labelAt = (head: Head, w: Wedge) => {
  const mid = (w.from + w.to) / 2;
  const p = polar(head, head.R + head.c * 1.6, mid);
  const sin = Math.sin(mid);
  const cos = Math.cos(mid);
  let anchor: "end" | "middle" | "start" = "middle";

  if (sin > 0.3) {
    anchor = "start";
  } else if (sin < -0.3) {
    anchor = "end";
  }

  // Name baseline: the two-line block hangs above, below or beside the point.
  let y = p.y + 1;

  if (cos > 0.5) {
    y = p.y - 16;
  } else if (cos < -0.5) {
    y = p.y + 11;
  }

  return { anchor, lower: cos < 0, x: p.x, y };
};

const WedgeMarks = ({ head, w }: { head: Head; w: Wedge }) => {
  const label = labelAt(head, w);

  return (
    <>
      <HitPath d={slicePath(head, w, head.R + head.c * 2)} />
      {w.seeds.map((seed) => (
        <SeedMark
          glyph={w.glyph}
          key={`${w.group.label}-${seed.k}`}
          seed={seed}
          small={head.c < SMALL_HEAD}
        />
      ))}
      <text
        className="fade fill-text t-halo"
        style={stagger(w.index + 4, "series")}
        textAnchor={label.anchor}
        x={label.x}
        y={label.y}
      >
        <tspan className={`t-label ${w.hero ? "" : "fill-muted"}`}>
          {w.group.label}
        </tspan>
        <tspan className="t-value" dy={14} x={label.x}>
          {w.group.value}
        </tspan>
      </text>
    </>
  );
};

/** Fine radial hairlines between wedges, and an engraved ring at the rim. */
const Engraving = ({ head }: { head: Head }) => (
  <g className="fade" style={stagger(0, "series")}>
    <DotRing
      cx={head.cx}
      cy={head.cy}
      r={head.R + head.c * 0.8}
      step={RING_STEP.guide}
      tone="fill-l5"
    />
    {head.wedges.map((w) => {
      const p = polar(head, head.c * CUT_FROM, w.from);
      const q = polar(head, head.R + head.c * 0.8, w.from);

      return (
        <line
          className="stroke-l4"
          key={`cut-${w.group.label}`}
          strokeWidth={1}
          x1={p.x}
          x2={q.x}
          y1={p.y}
          y2={q.y}
        />
      );
    })}
  </g>
);

/**
 * L14 A hundred donors. Shares of a whole as one engraved seed head: a
 * sunflower with one seed per unit, cut into contiguous wedges by group,
 * each with its own glyph, every seed clear of its wedge's edges. The largest is the hero, in solid
 * ink seeds.
 */
export const HundredField = (props: HundredFieldProps) => {
  const { data } = props;
  const height = props.height ?? 460;
  const unit = props.unit ?? "";
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const hover = useHover<number>();

  const byValue = [...data.keys()].toSorted(
    (a, b) => (data[b]?.value ?? 0) - (data[a]?.value ?? 0)
  );

  const hero =
    props.highlight === undefined
      ? (byValue[0] ?? 0)
      : data.findIndex((d) => d.label === props.highlight);

  return (
    <Plot>
      {(width) => {
        const noteH = noteSpace(props.unitNote, width - 16, 24);
        // The wedge angles don't depend on the radius, so a probe head gives
        // the label sides; the head then grows until head and labels fill
        // the width, and the whole is centred.
        const probe = sunflower(data, hero, { R: 100, cx: 0, cy: 0 });

        const spanAt = (r: number) => {
          const c = r / Math.sqrt(Math.max(1, total));
          const rim = r + Math.max(0.8 * c + 2, 7);
          let lo = -rim;
          let hi = rim;

          for (const w of probe.wedges) {
            const mid = (w.from + w.to) / 2;
            const px = (r + c * 1.6) * Math.sin(mid);

            const room = Math.max(
              sansWidth(w.group.label, 11),
              sansWidth(String(w.group.value), 11)
            );

            if (Math.sin(mid) > 0.3) {
              hi = Math.max(hi, px + room);
            } else if (Math.sin(mid) < -0.3) {
              lo = Math.min(lo, px - room);
            } else {
              lo = Math.min(lo, px - room / 2);
              hi = Math.max(hi, px + room / 2);
            }
          }

          return { hi, lo };
        };

        let R = Math.max(40, (height - noteH - 2 * LABEL_H) / 2 - 12);

        while (R > 40 && spanAt(R).hi - spanAt(R).lo > width) {
          R -= 1;
        }

        const span = spanAt(R);

        // On narrow screens the head is width-bound: drop the unused height.
        const svgH = Math.min(
          height,
          Math.round(2 * (R + 12 + LABEL_H) + noteH)
        );

        const head = sunflower(data, hero, {
          R,
          cx: Math.round((width - (span.hi - span.lo)) / 2 - span.lo) + 0.5,
          cy: Math.round((svgH - noteH) / 2),
        });

        const tip = hover.key === null ? undefined : head.wedges[hover.key];
        const tipAt = tip === undefined ? undefined : labelAt(head, tip);

        return (
          <div className="relative">
            <ChartSvg
              height={svgH}
              label={`${`${total} ${unit}`.trim()}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}
              leave={hover.clear}
              title={props.title ?? "Shares of the whole, one seed each"}
              width={width}
            >
              <Engraving head={head} />
              {head.wedges.map((w) => (
                <DimGroup
                  dim={hover.dim(w.index)}
                  key={w.group.label}
                  onPointerEnter={hover.enter(w.index)}
                >
                  <WedgeMarks head={head} w={w} />
                </DimGroup>
              ))}
              <FootNote height={svgH} text={props.unitNote} width={width} />
            </ChartSvg>
            {tip !== undefined && tipAt !== undefined && (
              <Tooltip
                // Off the head: under a lower label, over an upper one.
                place={tipAt.lower ? "below" : "above"}
                x={tipAt.x}
                y={tipAt.lower ? tipAt.y + 18 : tipAt.y - 12}
              >
                <TipText
                  facts={[`${tip.group.value} of ${total} ${unit}`.trim()]}
                  lead={tip.group.label}
                />
              </Tooltip>
            )}
          </div>
        );
      }}
    </Plot>
  );
};
