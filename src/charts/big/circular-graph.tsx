import { useMemo, useState } from "react";

import type { NoteProps } from "../../schema/options";
import { Plot } from "../core";
import { plain } from "../glance/util-a";
import { RING_STEP } from "../marks";
import { NetworkLive, PlacedCaption, SelectedRing } from "../network";
import { FOCUS_RING, useNodeSelection } from "../network-select";
import {
  STEP_FILL,
  adjacencyOf,
  linkStepOf,
  pickNode,
  reachText,
  stepsFrom,
} from "../network-steps";
import type { Step } from "../network-steps";
import { FootNote } from "../plot-note";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { DotRing } from "../texture";
import { noteSpace, sansWidth, stagger } from "../util";
import { captionSpot } from "./caption-spot";
import type { Cubic } from "./caption-spot";
import type { RingData } from "./circular-graph.data";

interface CircularGraphProps extends NoteProps {
  data: RingData;
  format?: (v: number) => string;
  height?: number;
  /** Node id(s) labelled at rest; defaults to the two largest of each group. */
  highlight?: string | string[];
  /** Word after a node's link count in its caption, e.g. "borders shown". */
  linkUnit?: string;
  /** Unit after a node's size in its caption. */
  sizeUnit?: string;
  /** Node id selected until the pointer or keys choose another; everything fades out from it by links. */
  selected?: string;
  /** The accessible name; the default reads the data. */
  title?: string;
}

/** A node placed on the ring. */
interface Bead {
  angle: number;
  degree: number;
  fill: string;
  group: string;
  /** The best-connected node: the one mark in ink. */
  hero: boolean;
  hub: boolean;
  id: string;
  r: number;
  size: number;
  x: number;
  y: number;
}

/** A link drawn as a chord-like curve inside the ring. */
interface Chord {
  curve: Cubic;
  d: string;
  id: string;
  source: string;
  target: string;
  weight: number;
}

interface RingLayout {
  beads: Bead[];
  byId: Map<string, Bead>;
  chords: Chord[];
  cx: number;
  cy: number;
  /** Pointer radius round each node: as wide as the ring spacing allows. */
  hitR: number;
  maxWeight: number;
  neighbours: Map<string, string[]>;
  /** Ring radius: the beads sit on it. */
  R: number;
}

/**
 * Lightness is data: the best-linked groups are brightest on the dark
 * card, a fill tone per pair of ranks. Ink is kept for the hero.
 */
const LADDER = [
  "fill-l2",
  "fill-l2",
  "fill-l3",
  "fill-l3",
  "fill-l4",
  "fill-l4",
  "fill-l5",
  "fill-l5",
];

/**
 * Chords at rest: one tone at one opacity, so the web glows brighter where
 * links overlap. Heavier links draw 1.5px, the rest 1px.
 */
const CHORD_OPACITY = 0.14;

const chordWidth = (weight: number, maxWeight: number) =>
  weight / maxWeight > 0.5 ? 1.5 : 1;

/** Largest pointer target worth giving a node: 22px radius, a 44px circle. */
const HIT_MAX = 22;

const groupFills = (data: RingData, strength: Map<string, number>) => {
  const totals = new Map<string, number>();

  for (const n of data.nodes) {
    totals.set(n.group, (totals.get(n.group) ?? 0) + (strength.get(n.id) ?? 0));
  }

  const ranked = [...totals.keys()].toSorted(
    (a, b) => (totals.get(b) ?? 0) - (totals.get(a) ?? 0)
  );

  return new Map(
    ranked.map((g, i) => [g, LADDER[Math.min(i, LADDER.length - 1)]])
  );
};

const hubIds = (data: RingData, highlight: string | string[] | undefined) => {
  if (highlight !== undefined) {
    return new Set([highlight].flat());
  }

  const hubs = new Set<string>();

  for (const g of new Set(data.nodes.map((n) => n.group))) {
    const members = data.nodes
      .filter((n) => n.group === g)
      .toSorted((a, b) => b.size - a.size);

    for (const n of members.slice(0, 2)) {
      hubs.add(n.id);
    }
  }

  return hubs;
};

/** Cubic through two control points pulled toward the centre: near pairs loop deep, far pairs cross the middle. */
const chordCurve = (
  a: Bead,
  b: Bead,
  cx: number,
  cy: number,
  R: number
): Cubic => {
  let gap = Math.abs(a.angle - b.angle) % (Math.PI * 2);

  if (gap > Math.PI) {
    gap = Math.PI * 2 - gap;
  }

  const k = 0.18 + 0.32 * (1 - gap / Math.PI);

  const c = (n: Bead) => ({
    x: cx + R * k * Math.cos(n.angle),
    y: cy + R * k * Math.sin(n.angle),
  });

  return [a, c(a), c(b), b];
};

const pathOf = ([a, c1, c2, b]: Cubic) =>
  `M${a.x.toFixed(1)},${a.y.toFixed(1)}C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;

/** Clear space round a small ring: just its biggest bead, so the ink runs edge to edge. */
const SMALL_MARGIN = 8;

/*
 * One axis of a small ring's frame. `along` is the hero name's share of the
 * axis (the cosine or sine of its angle), signed toward its side; `spike` is
 * how far the name reaches past the ring.
 */

/** The largest radius that fits the ring and the hero's name across `room`. */
const axisRadius = (room: number, spike: number, along: number) => {
  const a = Math.abs(along);

  return Math.min(
    room / 2 - SMALL_MARGIN,
    (room - SMALL_MARGIN - spike * a) / (1 + a)
  );
};

/** The ring's centre on the axis: the name's side gets its room, the slack is shared. */
const axisCentre = (room: number, spike: number, along: number, R: number) => {
  const bare = R + SMALL_MARGIN;
  const named = Math.max(bare, (R + spike) * Math.abs(along));
  const [lo, hi] = along < 0 ? [named, bare] : [bare, named];

  return lo + (room - lo - hi) / 2;
};

/**
 * Where the ring goes. Wide: centred, with room all round for the names.
 * Small: only the hero is named, so the ring takes the plot, shrunk and
 * shifted just enough for the hero's name to fit on its side.
 */
const ringFrame = (
  width: number,
  plotH: number,
  hero: { angle: number; reach: number } | null
) => {
  if (width >= 560 || hero === null) {
    const margin = width < 560 ? SMALL_MARGIN : 84;

    return {
      R: Math.max(60, Math.min(width / 2, plotH / 2) - margin),
      cx: width / 2,
      cy: plotH / 2,
    };
  }

  const [cos, sin] = [Math.cos(hero.angle), Math.sin(hero.angle)];

  const R = Math.max(
    60,
    Math.min(
      axisRadius(width, hero.reach, cos),
      axisRadius(plotH, hero.reach, sin)
    )
  );

  return {
    R,
    cx: axisCentre(width, hero.reach, cos, R),
    cy: axisCentre(plotH, hero.reach, sin, R),
  };
};

/** A bead's radius: area is size. */
const beadR = (size: number, maxSize: number, small: boolean) =>
  Math.max(2.2, (small ? 6 : 10) * Math.sqrt(size / maxSize));

/** Gap between a bead and its name. */
const LABEL_GAP = 6;

const layoutRing = (
  data: RingData,
  width: number,
  plotH: number,
  highlight: string | string[] | undefined
): RingLayout => {
  const small = width < 560;

  const neighbours = new Map<string, string[]>(
    data.nodes.map((n) => [n.id, []])
  );

  const strength = new Map<string, number>();

  for (const l of data.links) {
    neighbours.get(l.source)?.push(l.target);
    neighbours.get(l.target)?.push(l.source);
    strength.set(l.source, (strength.get(l.source) ?? 0) + l.weight);
    strength.set(l.target, (strength.get(l.target) ?? 0) + l.weight);
  }

  const fills = groupFills(data, strength);
  const hubs = hubIds(data, highlight);
  const heroId = [...strength].toSorted((a, b) => b[1] - a[1])[0]?.[0];
  const maxSize = Math.max(...data.nodes.map((n) => n.size));
  const step = (Math.PI * 2) / data.nodes.length;
  const angleAt = (i: number) => -Math.PI * 0.56 + i * step;
  const heroAt = data.nodes.findIndex((n) => n.id === heroId);
  const heroNode = data.nodes[heroAt];

  const { R, cx, cy } = ringFrame(
    width,
    plotH,
    heroAt === -1
      ? null
      : {
          angle: angleAt(heroAt),
          // The name's far end, from the ring: bead, gap, then the name itself.
          reach:
            beadR(heroNode.size, maxSize, small) +
            LABEL_GAP +
            sansWidth(heroNode.id, 11),
        }
  );

  const beads = data.nodes.map((n, i): Bead => {
    const angle = angleAt(i);

    return {
      angle,
      degree: neighbours.get(n.id)?.length ?? 0,
      fill: fills.get(n.group) ?? "fill-l3",
      group: n.group,
      hero: n.id === heroId,
      hub: hubs.has(n.id),
      id: n.id,
      r: beadR(n.size, maxSize, small),
      size: n.size,
      x: cx + R * Math.cos(angle),
      y: cy + R * Math.sin(angle),
    };
  });

  const byId = new Map(beads.map((b) => [b.id, b]));
  const chords: Chord[] = [];
  // Light chords first, so the heavier tones sit on top.
  const links = data.links.toSorted((a, b) => a.weight - b.weight);

  for (const l of links) {
    const a = byId.get(l.source);
    const b = byId.get(l.target);

    if (a !== undefined && b !== undefined) {
      const curve = chordCurve(a, b, cx, cy, R);
      chords.push({
        curve,
        d: pathOf(curve),
        id: `${l.source}~${l.target}`,
        source: l.source,
        target: l.target,
        weight: l.weight,
      });
    }
  }

  return {
    R,
    beads,
    byId,
    chords,
    cx,
    cy,
    hitR: Math.min(HIT_MAX, (R * step) / 2),
    maxWeight: Math.max(1, ...data.links.map((l) => l.weight)),
    neighbours,
  };
};

const BeadLabel = (props: { bead: Bead; bright: boolean }) => {
  const { bead } = props;
  const left = Math.cos(bead.angle) < 0;
  const deg = (bead.angle * 180) / Math.PI + (left ? 180 : 0);
  const off = bead.r + LABEL_GAP;

  return (
    <Label
      anchor={left ? "end" : "start"}
      className={
        props.bright ? "fill-ink pointer-events-none" : "pointer-events-none"
      }
      dy="0.35em"
      muted={!props.bright}
      transform={`translate(${bead.x + off * Math.cos(bead.angle)},${bead.y + off * Math.sin(bead.angle)}) rotate(${deg})`}
      voice="label"
    >
      {bead.id}
    </Label>
  );
};

const touchesBead = (c: Chord, id: string) =>
  c.source === id || c.target === id;

/** Everything at rest: chords drawing in, beads popping round the ring, hub labels; the hero and its chords in ink. */
const RingBase = (props: { layout: RingLayout; small: boolean }) => {
  const { beads, chords, cx, cy, maxWeight, R } = props.layout;
  const hero = beads.find((b) => b.hero);
  const leads = (c: Chord) => hero !== undefined && touchesBead(c, hero.id);

  // The hero's chords draw last, so nothing crosses over them.
  const ordered = [
    ...chords.filter((c) => !leads(c)),
    ...chords.filter((c) => leads(c)),
  ];

  return (
    <g className="transition-opacity group-data-[focus=true]/ring:opacity-50">
      <g className="fade" style={stagger(0)}>
        <DotRing cx={cx} cy={cy} r={R} step={RING_STEP.guide} tone="fill-l5" />
      </g>
      <g className="cap-round stroke-ink" fill="none">
        {ordered.map((c, i) => {
          const lead = leads(c);

          return (
            <path
              className="draw"
              d={c.d}
              key={c.id}
              pathLength={1}
              strokeOpacity={lead ? 1 : CHORD_OPACITY}
              strokeWidth={lead ? 1.5 : chordWidth(c.weight, maxWeight)}
              style={stagger(i * 0.4, "dense")}
            />
          );
        })}
      </g>
      {beads.map((b, i) => (
        <circle
          className={`pop ${b.hero ? "fill-hero" : b.fill}`}
          cx={b.x}
          cy={b.y}
          key={b.id}
          r={b.r}
          style={stagger(i, "fine")}
        />
      ))}
      {/* Small plots name only the hero: there is no room round the ring for the rest. Selected, the names step aside for the focus layer's. */}
      <g className="transition-opacity group-data-[focus=true]/ring:opacity-0">
        <g className="fade" style={stagger(12)}>
          {beads.flatMap((b) =>
            b.hero || (b.hub && !props.small)
              ? [<BeadLabel bead={b} bright={b.hero} key={b.id} />]
              : []
          )}
        </g>
      </g>
    </g>
  );
};

/**
 * The selected node and what it reaches, redrawn above the faded ring: its
 * direct chords and neighbours in ink, what is two steps out in a mid tone,
 * and its name and reach beside it. Small plots leave out the neighbours'
 * names: there is no room round the ring for them.
 */
const FocusLayer = (props: {
  /** The node's size and link count, the caption's third line. */
  facts: string;
  layout: RingLayout;
  small: boolean;
  steps: ReadonlyMap<string, Step>;
  width: number;
}) => {
  const { beads, byId, chords } = props.layout;
  const { steps } = props;

  const [bead] = [...steps].flatMap(([id, step]) =>
    step === 0 ? (byId.get(id) ?? []) : []
  );

  if (bead === undefined) {
    return null;
  }

  const inRange = [...steps].flatMap(([id, step]) => {
    const b = byId.get(id);

    return b === undefined ? [] : [{ b, step }];
  });

  const direct = inRange.filter((n) => n.step === 1);
  const note = reachText(steps);

  const spot = captionSpot(
    props.layout,
    {
      h: 42,
      w:
        Math.max(...[bead.id, note, props.facts].map((t) => sansWidth(t, 11))) +
        8,
    },
    beads,
    chords.map((c) => c.curve)
  );

  const chordsAt = (step: Step) =>
    chords.filter((c) => linkStepOf(steps, c.source, c.target) === step);

  return (
    <g className="pointer-events-none">
      <g className="cap-round" fill="none">
        <g className="stroke-l3">
          {chordsAt(2).map((c) => (
            <path d={c.d} key={c.id} />
          ))}
        </g>
        <g className="stroke-ink" strokeWidth={1.5}>
          {chordsAt(1).map((c) => (
            <path d={c.d} key={c.id} />
          ))}
        </g>
      </g>
      {inRange
        .toSorted((a, b) => b.step - a.step)
        .map((n) => (
          <circle
            className={STEP_FILL[n.step]}
            cx={n.b.x}
            cy={n.b.y}
            key={n.b.id}
            r={n.b.r}
          />
        ))}
      <SelectedRing cx={bead.x} cy={bead.y} r={bead.r} />
      {!props.small &&
        direct.map((n) => <BeadLabel bead={n.b} bright={false} key={n.b.id} />)}
      <PlacedCaption name={bead.id} note={note} x={spot.x} y={spot.y - 7} />
      <Label anchor="middle" muted voice="axis" x={spot.x} y={spot.y + 18}>
        {props.facts}
      </Label>
    </g>
  );
};

/** Line height of the neighbour list under a small ring, and the air over it. */
const LIST_LINE = 14;
const LIST_GAP = 10;

/** Names set in centred lines that fit the width; a name is never split. */
const nameLines = (names: string[], width: number) => {
  const lines: string[] = [];

  for (const name of names) {
    const last = lines.at(-1);

    if (
      last !== undefined &&
      sansWidth(`${last} · ${name}`, 11) <= width - 16
    ) {
      lines[lines.length - 1] = `${last} · ${name}`;
    } else {
      lines.push(name);
    }
  }

  return lines;
};

/** The direct neighbours of one node, listed under a ring too small to name them. */
const NeighbourList = (props: {
  lines: string[];
  width: number;
  y: number;
}) => (
  <g className="pointer-events-none">
    {props.lines.map((line, k) => (
      <Label
        anchor="middle"
        key={line}
        voice="label"
        x={props.width / 2}
        y={props.y + LIST_GAP + k * LIST_LINE}
      >
        {line}
      </Label>
    ))}
  </g>
);

const RingSvg = (props: {
  data: RingData;
  format: (v: number) => string;
  height: number;
  highlight?: string | string[];
  linkUnit?: string;
  note?: string;
  onReplay: () => void;
  selected?: string;
  sizeUnit?: string;
  take: number;
  title?: string;
  width: number;
}) => {
  const { data, highlight, take, width } = props;
  const small = width < 560;
  const sel = useNodeSelection(props.selected);
  // Notes and ring shrink with the column: no empty bands on a phone.
  const noteH = noteSpace(props.note, width - 16, 18);
  const plotH = Math.min(props.height, width + (small ? 60 : 168));

  // Room for the longest list, so choosing a node never moves the page.
  const listH = useMemo(() => {
    const adjacency = adjacencyOf(
      data.nodes.map((n) => n.id),
      data.links
    );

    const most = Math.max(
      0,
      ...[...adjacency.values()].map(
        (names) => nameLines([...names], width).length
      )
    );

    return small ? most * LIST_LINE + LIST_GAP : 0;
  }, [data, small, width]);

  const height = plotH + listH + noteH;

  const layout = useMemo(
    () => layoutRing(data, width, plotH, highlight),
    [data, width, plotH, highlight]
  );

  // Same element between renders, so a selection only re-renders the focus layer. The key replays the entry.
  const base = useMemo(
    () => <RingBase key={take} layout={layout} small={small} />,
    [layout, small, take]
  );

  const label =
    props.title ??
    `${data.nodes.length} nodes on a ring, ${data.links.length} links`;

  const ids = layout.beads.map((b) => b.id);

  const bound = sel.bind({
    find: (x, y, reach) =>
      layout.beads[pickNode(layout.beads, x, y, reach)]?.id ?? null,
    height,
    ids,
    onEmptyTap: props.onReplay,
    width,
  });

  const focus =
    sel.selected === null ? undefined : layout.byId.get(sel.selected);

  const steps =
    focus === undefined
      ? null
      : stepsFrom(adjacencyOf(ids, data.links), focus.id);

  const facts =
    focus === undefined
      ? ""
      : `${[props.format(focus.size), props.sizeUnit].filter(Boolean).join(" ")} · ${focus.degree} ${props.linkUnit ?? "links"}`;

  // With nothing chosen the list names the hero's neighbours, its links in ink.
  const listed = focus ?? layout.beads.find((b) => b.hero);

  const names =
    listed === undefined ? [] : (layout.neighbours.get(listed.id) ?? []);

  return (
    <div className="relative">
      <ChartSvg
        className={`group/ring cursor-pointer ${FOCUS_RING}`}
        data-focus={steps !== null}
        desc="Arrow keys step through the nodes; Escape clears."
        height={height}
        label={label}
        leave={bound.leave}
        width={width}
        {...bound.svg}
      >
        {base}
        {steps === null ? null : (
          <FocusLayer
            facts={facts}
            layout={layout}
            small={small}
            steps={steps}
            width={width}
          />
        )}
        {small ? (
          <NeighbourList
            lines={nameLines(names, width)}
            width={width}
            y={plotH}
          />
        ) : null}
        <FootNote height={height} text={props.note} width={width} />
      </ChartSvg>
      <NetworkLive
        text={
          focus === undefined || steps === null
            ? ""
            : `${focus.id}: ${reachText(steps)}, ${facts}`
        }
      />
    </div>
  );
};

/**
 * B1 Nodes sit on a ring grouped together, dot area = size; links curve inside the ring like chords. Hover, tap or
 * arrow to a node and everything fades out from it by links: it and its direct
 * borders in ink, two steps in a mid tone, the rest near the paper, with its
 * name and reach beside it; click empty space to replay the entry.
 */
export const CircularGraph = (props: CircularGraphProps) => {
  const { data } = props;
  const format = props.format ?? plain;
  const [take, setTake] = useState(0);

  return (
    <Plot>
      {(width) => (
        <RingSvg
          data={data}
          format={format}
          height={props.height ?? 660}
          highlight={props.highlight}
          linkUnit={props.linkUnit}
          note={props.unitNote}
          onReplay={() => {
            setTake((t) => t + 1);
          }}
          selected={props.selected}
          sizeUnit={props.sizeUnit}
          take={take}
          title={props.title}
          width={width}
        />
      )}
    </Plot>
  );
};
