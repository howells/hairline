import { scaleLinear } from "d3-scale";
import { useContext, useMemo, useRef } from "react";
import type { RefObject } from "react";

import type { NoteProps } from "../../schema/options";
import { Control } from "../control";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { DimGroup, HitRect, TipText } from "../hover";
import { Bar, Dot, Ring } from "../markers";
import { usePlayhead } from "../playback";
import { FootNote } from "../plot-note";
import { PrintWidth } from "../print";
import { HRule } from "../rules";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { Hatch } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { cx, noteSpace, sansWidth } from "../util";
import type { RaceData, RaceSeries } from "./bar-race.data";
import { ControlSlot } from "./control-slot";
import { flowing, useLeap, useSettle } from "./race-motion";
import { labelRoom, plain, textWidth } from "./util-a";
import { CONTROL_SLOT_H } from "./util-b";

interface BarRaceProps extends NoteProps {
  data: RaceData;
  height?: number;
  format?: (v: number) => string;
  /** Milliseconds per period. */
  speed?: number;
  /** Label of a series to keep in the hero colour whatever its rank. */
  highlight?: string;
}

interface Standing {
  i: number;
  v: number;
}

/** Whole grouped numbers: the values pass through fractions as they race. */
const whole = (v: number) => plain(Math.round(v));

/**
 * Period labels in the broadsheet style, for the stops that show: "Q1 2025"
 * splits into a quarter and a year, and the year is printed on the first
 * shown stop and wherever it changes ("Q1 2025 · Q3 · Q1 2026 · Q3"). The
 * current period always reads in full. Labels without a year pass through.
 */
const periodLabels = (periods: string[], shown: number[], current: number) => {
  const out = new Map<number, string>();
  let year = "";

  for (const k of shown) {
    const [part, y = ""] = periods[k].split(" ");
    out.set(k, y !== year || k === current ? periods[k] : part);
    year = y;
  }

  return out;
};

/** Each value's bar length: the longest fills the room. */
const lengths = (values: readonly number[], room: number) => {
  const most = Math.max(1, ...values);

  return values.map((v) => (v / most) * room);
};

/**
 * Bar lengths at `t`. They come to whole pixels at every period, so a race at
 * rest is crisp, and slide between them, since a bar that moves in whole
 * pixels stutters.
 */
const barLengths = (
  data: RaceData,
  values: readonly number[],
  t: number,
  room: number
) => {
  const rounding = (k: number) =>
    lengths(
      data.series.map((s) => s.values[k]),
      room
    ).map((w) => Math.round(w) - w);

  const k = Math.floor(t);
  const here = rounding(k);
  const next = rounding(Math.min(data.periods.length - 1, k + 1));

  return lengths(values, room).map(
    (w, i) => w + here[i] + (next[i] - here[i]) * (t - k)
  );
};

/** The y of a rank, whole pixels at each row and sliding between them. */
const rowY = (rank: number, top: number, pitch: number) => {
  const row = (r: number) => Math.round(top + pitch * (r + 0.5));
  const above = row(Math.floor(rank));

  return above + (row(Math.ceil(rank)) - above) * (rank % 1);
};

/** Under reduced motion, a played race steps one period this often, in ms. */
const REDUCED_STEP = 900;

/**
 * The race clock: one period every `speed` ms once revealed and on screen.
 * Under reduced motion it starts on the final period and Play steps period
 * by period.
 */
const useRaceClock = (
  box: RefObject<HTMLDivElement | null>,
  last: number,
  speed: number
) =>
  usePlayhead({
    box,
    end: last,
    rate: speed,
    reduced: "step",
    start: last,
    step: { every: REDUCED_STEP, unit: 1 },
  });

interface TrackProps {
  current: string;
  /** Where the track starts: under the bars' left edge. */
  left: number;
  narrow: boolean;
  onSeek: (k: number) => void;
  periods: string[];
  t: number;
  width: number;
  y: number;
}

/** Room kept between two stop labels, px. */
const LABEL_GAP = 8;

/**
 * The stops labelled on a narrow track: each year's first period and the
 * current one. A year's first period gives way when it would touch the
 * current period's label.
 */
const narrowStops = (
  periods: string[],
  cur: number,
  x: (k: number) => number
) => {
  const last = periods.length - 1;

  // Horizontal extent of a stop's full label as the track sets it.
  const extent = (k: number) => {
    const w = sansWidth(periods[k], 11);
    const left = k === last ? x(k) + 4 - w : x(k) - w / 2;

    return { left, right: left + w };
  };

  const here = extent(cur);

  const firsts = periods.flatMap((p, k) =>
    k === 0 || periods[k - 1].split(" ")[1] !== p.split(" ")[1] ? [k] : []
  );

  return [
    ...firsts.filter((k) => {
      const e = extent(k);

      return (
        k !== cur &&
        (e.right + LABEL_GAP < here.left || e.left > here.right + LABEL_GAP)
      );
    }),
    cur,
  ].toSorted((a, b) => a - b);
};

/**
 * Period scrubber: a hairline with one stop per period, the elapsed part a
 * 2px ink rule. The current period's label is the race's only date. Click a
 * stop to jump.
 */
const Track = (p: TrackProps) => {
  const last = p.periods.length - 1;

  // Every label is centred on its stop, so the track stops half the last
  // label short of the edge rather than pulling that label onto its neighbour.
  const x = scaleLinear()
    .domain([0, last])
    .range([
      p.left,
      p.width - Math.max(4, sansWidth(p.periods[last] ?? "") / 2),
    ]);

  const cur = p.periods.indexOf(p.current);

  // Narrow: each year's first period and the current one, in full.
  const labels = p.narrow
    ? new Map(narrowStops(p.periods, cur, x).map((k) => [k, p.periods[k]]))
    : periodLabels(
        p.periods,
        p.periods.map((_, k) => k),
        cur
      );

  return (
    <g>
      <HRule kind="rule" x0={x(0)} x1={x(last)} y={p.y} />
      <line
        className="stroke-ink"
        x1={x(0)}
        x2={x(p.t)}
        y1={Math.round(p.y)}
        y2={Math.round(p.y)}
        strokeWidth={2}
      />
      {/* One 44px-tall target along the whole track: a tap seeks the nearest stop. */}
      <HitRect
        className="cursor-pointer"
        x={x(0) - 22}
        y={p.y - 30}
        width={x(last) - x(0) + 44}
        height={44}
        onClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();

          const local =
            x(0) -
            22 +
            ((e.clientX - box.left) / box.width) * (x(last) - x(0) + 44);

          p.onSeek(Math.max(0, Math.min(last, Math.round(x.invert(local)))));
        }}
      />
      {p.periods.map((period, k) => {
        const passed = k <= p.t;
        const text = labels.get(k);

        return (
          <g key={period} className="pointer-events-none">
            {passed ? (
              <Dot className="fill-hero" cx={x(k)} cy={p.y} size="sm" />
            ) : (
              <Ring className="stroke-l5" cx={x(k)} cy={p.y} size="sm" />
            )}
            {text === undefined ? null : (
              <Label
                anchor="middle"
                voice={period === p.current ? "value" : "axis"}
                x={x(k)}
                y={p.y - 10}
              >
                {text}
              </Label>
            )}
          </g>
        );
      })}
    </g>
  );
};

interface RacerProps {
  barH: number;
  dimmed: boolean;
  /** Pattern id of the hatch for engraved bars. */
  hatch: string;
  /** Solid ink over the hatch. */
  hero: boolean;
  labelX: number;
  leader: boolean;
  onEnter: (x: number, y: number) => void;
  pitch: number;
  series: RaceSeries;
  value: string;
  w: number;
  width: number;
  y: number;
}

/** The leader's ink and tone fade across, so a change of lead is not a flash. */
const HAND_OVER = "duration-change motion-reduce:transition-none";

/** One racer: label, squared bar and value, on its way to its rank's row. */
const Racer = (p: RacerProps) => {
  const bar = {
    dir: "right",
    h: p.barH,
    moving: true,
    w: p.w,
    x: p.labelX,
    y: -p.barH / 2,
  } as const;

  return (
    <DimGroup
      dim={p.dimmed}
      style={{ transform: `translateY(${p.y}px)` }}
      onPointerEnter={() => {
        p.onEnter(p.labelX + p.w, p.y);
      }}
    >
      <HitRect x={0} y={-p.pitch / 2} width={p.width} height={p.pitch} />
      <Label
        anchor="end"
        className={cx("transition-colors", HAND_OVER)}
        dy="0.35em"
        muted={!p.leader}
        voice="label"
        x={p.labelX - 10}
        y={0}
      >
        {p.series.label}
      </Label>
      <Bar {...bar} fill={paint(p.hatch)} />
      <Bar
        {...bar}
        className={cx(
          "fill-hero transition-opacity",
          HAND_OVER,
          p.hero ? "opacity-100" : "opacity-0"
        )}
        fill="none"
        outline="stroke-hero"
      />
      <Label
        className={cx("transition-colors", HAND_OVER)}
        dy="0.36em"
        muted={!p.leader}
        voice="value"
        x={p.labelX + p.w + 8}
        y={0}
      >
        {p.value}
      </Label>
    </DimGroup>
  );
};

const PlayIcon = (props: { done: boolean; playing: boolean }) => {
  if (props.done) {
    return (
      <path
        d="M7.5 3.2A3.6 3.6 0 1 0 8 6"
        className="fill-none stroke-current"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
    );
  }

  if (props.playing) {
    return <path d="M1 1h2.4v8H1zM5.6 1H8v8H5.6z" className="fill-current" />;
  }

  return <path d="M1 0.8 8.4 5 1 9.2z" className="fill-current" />;
};

const buttonText = (done: boolean, playing: boolean) => {
  if (done) {
    return "Replay";
  }

  return playing ? "Pause" : "Play";
};

/** Side margins: room for the names, and for the widest value after the longest bar. */
const margins = (data: RaceData, format: (v: number) => string) => ({
  bottom: 44,
  // The longest name, or half the first stop's label if that is wider.
  left: Math.max(
    labelRoom(
      data.series.map((s) => s.label),
      "t-label"
    ) + 10,
    Math.ceil(textWidth(data.periods[0], "t-axis") / 2)
  ),
  right:
    8 +
    labelRoom(
      data.series.flatMap((s) => s.values.map((v) => format(v))),
      "t-value"
    ),
  top: 4,
});

const standings = (values: number[]) => {
  const order: Standing[] = values
    .map((v, i) => ({ i, v }))
    .toSorted((a, b) => b.v - a.v);

  const rank = Array.from({ length: values.length }, () => 0);

  for (const [r, s] of order.entries()) {
    rank[s.i] = r;
  }

  return { order, rank };
};

/**
 * G16 A ranking that re-sorts as the values animate through
 * the periods, flowing from one to the next. Bars are squared with a 2px corner; the leader is solid ink
 * and the rest are hatched inside a crisp 1px outline. The scrubber's current period is the only date. Starts
 * when scrolled into view, pauses off-screen, and shows the final period
 * under reduced motion.
 */
export const BarRace = (props: BarRaceProps) => {
  const print = useContext(PrintWidth) !== undefined;
  const { data } = props;
  // The plot's share of the height, under the control slot.
  const height = (props.height ?? 460) - CONTROL_SLOT_H;
  const format = props.format ?? whole;
  const last = data.periods.length - 1;
  const box = useRef<HTMLDivElement>(null);
  const tex = useTextureIds("race");
  const hatch = tex("hatch");
  const clock = useRaceClock(box, last, props.speed ?? 1500);
  const hover = useHover<number>();

  const flows = useMemo(
    () => data.series.map((s) => flowing(s.values)),
    [data]
  );

  const {
    leap,
    shown: [t, ...values],
  } = useLeap([clock.t, ...flows.map((at) => at(clock.t))], clock.reduced);

  const { order, rank } = standings(values);
  const places = useSettle(rank, clock.reduced);
  const period = data.periods[Math.min(last, Math.round(clock.t))];
  const label = `Bar race, ${data.periods[0]} to ${data.periods[last]}. ${period}: ${order.map((s) => `${data.series[s.i].label} ${format(s.v)}`).join(", ")}`;
  const action = buttonText(clock.done, clock.playing);

  const m = useMemo(() => margins(data, format), [data, format]);

  return (
    <div ref={box} className="relative">
      <ControlSlot>
        <Control
          label={`${action} the race`}
          onClick={() => {
            if (clock.done) {
              leap();
            }

            clock.handleToggle();
          }}
        >
          <svg width={9} height={10} viewBox="0 0 9 10" aria-hidden>
            <PlayIcon done={clock.done} playing={clock.playing} />
          </svg>
          {action}
        </Control>
      </ControlSlot>
      <Plot
        overlay={
          hover.at === null ? null : (
            <Tooltip clear={40} place="beside" x={hover.at.x} y={hover.at.y}>
              <TipText
                facts={[
                  format(values[hover.at.key]),
                  `#${rank[hover.at.key] + 1} in ${period}`,
                ]}
                lead={data.series[hover.at.key].label}
              />
            </Tooltip>
          )
        }
      >
        {(width) => {
          const pitch = (height - m.top - m.bottom) / data.series.length;

          const bars = barLengths(data, values, t, width - m.left - m.right);

          const svgH = height + noteSpace(props.unitNote, width - 16, 22);

          return (
            <ChartSvg
              height={svgH}
              label={label}
              leave={hover.clear}
              width={width}
            >
              <defs>
                <Hatch id={hatch} tone="fill-l4" />
              </defs>
              {data.series.map((s, i) => (
                <Racer
                  key={s.label}
                  barH={Math.min(36, pitch * 0.68)}
                  dimmed={hover.dim(i)}
                  hatch={hatch}
                  hero={
                    props.highlight === undefined
                      ? rank[i] === 0
                      : props.highlight === s.label
                  }
                  labelX={m.left}
                  leader={rank[i] === 0}
                  onEnter={hover.showAt(i)}
                  pitch={pitch}
                  series={s}
                  value={format(values[i])}
                  w={bars[i]}
                  width={width}
                  y={rowY(places[i], m.top, pitch)}
                />
              ))}
              {print ? null : (
                <Track
                  current={period}
                  left={m.left}
                  narrow={width < 520}
                  onSeek={(k) => {
                    leap();
                    clock.handleSeek(k);
                  }}
                  periods={data.periods}
                  t={t}
                  width={width}
                  y={height - 14}
                />
              )}
              <FootNote height={svgH} text={props.unitNote} width={width} />
            </ChartSvg>
          );
        }}
      </Plot>
    </div>
  );
};
