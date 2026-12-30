import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
} from "d3-force";
import type {
  Simulation,
  SimulationLinkDatum,
  SimulationNodeDatum,
} from "d3-force";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent, RefObject } from "react";

import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { useReducedMotion, useReveal } from "../hooks";
import { HitCircle, TipText } from "../hover";
import { NetworkLive, NodeCaption, PlacedCaption } from "../network";
import { FOCUS_RING, useNodeSelection } from "../network-select";
import {
  REACH,
  STEP_FILL,
  STEP_STROKE,
  adjacencyOf,
  linkStepOf,
  pickNode,
  reachText,
  stepFade,
  stepOf,
  stepsFrom,
} from "../network-steps";
import type { Step } from "../network-steps";
import { FootNote } from "../plot-note";
import { PrintWidth } from "../print";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { clamp, noteSpace } from "../util";
import type { ForceLink, ForceNode } from "./force-graph.data";
import { LinkBundle } from "./link-bundle";
import { plain, textWidth } from "./util-a";
import { bundleLines } from "./util-b";

interface ForceGraphProps extends NoteProps {
  nodes: ForceNode[];
  links: ForceLink[];
  height?: number;
  format?: (v: number) => string;
  /** Node id selected until the pointer or keys choose another; everything fades out from it by links. */
  selected?: string;
}

interface SimNode extends SimulationNodeDatum {
  datum: ForceNode;
  r: number;
  hub: boolean;
}

/** An edge as drawn: typed endpoints, independent of d3's mutable link objects. */
interface Edge {
  id: string;
  s: SimNode;
  t: SimNode;
  value: number;
  hub: boolean;
}

interface Graph {
  nodes: SimNode[];
  edges: Edge[];
  maxLink: number;
}

/** Gap between a satellite and its name, px. */
const LABEL_GAP = 7;

/** Where the hub is pinned, relative to the plot centre. */
const HUB_Y = -6;

/** Satellites well to the left of the hub carry their label on the left. */
const labelLeft = (n: SimNode) => {
  const dx = n.x ?? 0;
  const dy = (n.y ?? 0) - HUB_Y;

  return !n.hub && dx < -0.4 * Math.hypot(dx, dy);
};

/** Nodes sized by sqrt(value); the hub is the biggest. */
const buildGraph = (nodes: ForceNode[], links: ForceLink[]): Graph => {
  const maxV = Math.max(...nodes.map((n) => n.value));
  let hubId = nodes[0].id;

  for (const n of nodes) {
    if (n.value === maxV) {
      hubId = n.id;
    }
  }

  const sim: SimNode[] = nodes.map((datum, i) => {
    const a = (i / nodes.length) * Math.PI * 2;
    const hub = datum.id === hubId;

    // The hub is pinned to the centre; satellites settle around it.
    return {
      datum,
      fx: hub ? 0 : null,
      fy: hub ? HUB_Y : null,
      hub,
      r: Math.max(9, 40 * Math.sqrt(datum.value / maxV)),
      x: Math.cos(a) * 12,
      y: Math.sin(a) * 12,
    };
  });

  const byId = new Map(sim.map((n) => [n.datum.id, n]));

  const edges = links.flatMap((l) => {
    const s = byId.get(l.source);
    const t = byId.get(l.target);

    return s === undefined || t === undefined
      ? []
      : [
          {
            hub: s.hub || t.hub,
            id: `${l.source}→${l.target}`,
            s,
            t,
            value: l.value,
          },
        ];
  });

  return { edges, maxLink: Math.max(...links.map((l) => l.value)), nodes: sim };
};

/**
 * Room kept around a node beyond its radius. Narrow plots (scale < 1) set
 * the hub's name inside it, so the hub needs less; satellites need more.
 */
const clearance = (hub: boolean, scale: number) => {
  if (scale < 1) {
    return hub ? 16 : 34;
  }

  return hub ? 44 : 40;
};

const makeSimulation = (g: Graph, scale: number) => {
  const links: SimulationLinkDatum<SimNode>[] = g.edges.map((e) => ({
    source: e.s,
    target: e.t,
  }));

  return (
    forceSimulation<SimNode>(g.nodes)
      .force(
        "link",
        forceLink<SimNode, SimulationLinkDatum<SimNode>>(links)
          .distance((_, i) => {
            const e = g.edges[i];

            return (e.hub ? 118 + (e.s.r + e.t.r) * 0.9 : 80) * scale;
          })
          .strength((_, i) => (g.edges[i].hub ? 0.7 : 0.22))
      )
      .force("charge", forceManyBody<SimNode>().strength(-340 * scale))
      .force(
        "collide",
        forceCollide<SimNode>((n) => n.r * scale + clearance(n.hub, scale))
      )
      // Wide plots spread sideways; narrow ones (scale < 1) spread down instead.
      .force("x", forceX<SimNode>(0).strength(scale < 1 ? 0.12 : 0.02))
      .force("y", forceY<SimNode>(HUB_Y).strength(scale < 1 ? 0.02 : 0.05))
      .alphaDecay(0.035)
      .stop()
  );
};

interface FieldProps {
  selected?: string;
  width: number;
  height: number;
  nodes: ForceNode[];
  links: ForceLink[];
  format: (v: number) => string;
  note?: string;
}

/** Runs the simulation (once visible) and redraws on every tick. */
const useForce = (
  graph: Graph,
  scale: number,
  shown: boolean,
  reduced: boolean
) => {
  const [, setFrame] = useState(0);
  const simRef = useRef<Simulation<SimNode, undefined> | null>(null);
  useEffect(() => {
    const sim = makeSimulation(graph, scale);
    simRef.current = sim;
    sim.on("tick", () => {
      setFrame((f) => f + 1);
    });

    if (shown && reduced) {
      // Settle off-screen, then one last (async) tick draws the result.
      sim.alpha(1);
      sim.tick(320);
      sim.alpha(0.002).restart();
    } else if (shown) {
      sim.alpha(1).restart();
    }

    return () => {
      sim.stop();
      sim.on("tick", null);
      simRef.current = null;
    };
  }, [graph, scale, shown, reduced]);

  const redraw = () => {
    setFrame((f) => f + 1);
  };

  return { redraw, simRef };
};

interface LinksProps {
  graph: Graph;
  /** Steps out from the selected node; null when none is selected. */
  steps: ReadonlyMap<string, Step> | null;
  at: (n: SimNode) => { x: number; y: number };
}

/** At rest the hero link is ink and the rest l4; selected, every link is toned by its steps. */
const linkTone = (steps: LinksProps["steps"], e: Edge, hero: boolean) => {
  if (steps !== null) {
    const step = linkStepOf(steps, e.s.datum.id, e.t.datum.id);

    return `${STEP_STROKE[step]} ${stepFade(step)}`;
  }

  return `transition-opacity ${hero ? "stroke-ink" : "stroke-l4"}`;
};

/** The hero link: the hub's strongest. */
const heroEdge = (graph: Graph) =>
  graph.edges.filter((e) => e.hub).toSorted((a, b) => b.value - a.value)[0];

/** Each link engraved as a bundle of 1–4 hairlines by strength. */
const ForceLinks = ({ graph, steps, at }: LinksProps) => {
  const hero = heroEdge(graph);

  return (
    <g>
      {graph.edges.map((e) => (
        <LinkBundle
          key={e.id}
          className={linkTone(steps, e, e === hero)}
          lines={bundleLines(e.value, graph.maxLink)}
          s={at(e.s)}
          t={at(e.t)}
        />
      ))}
    </g>
  );
};

interface DotProps {
  n: SimNode;
  at: { x: number; y: number };
  r: number;
  /** Label on the left (satellites left of the hub). */
  left: boolean;
  /** Steps from the selected node; null when none is selected. */
  step: Step | null;
  grabbing: boolean;
  onPointerDown: (e: PointerEvent<SVGGElement>) => void;
  onPointerMove: (e: PointerEvent<SVGGElement>) => void;
  onPointerUp: (e: PointerEvent<SVGGElement>) => void;
}

const labelX = (hub: boolean, left: boolean, x: number, r: number) => {
  if (hub) {
    return x;
  }

  return left ? x - r - 7 : x + r + 7;
};

const labelAnchor = (hub: boolean, left: boolean) => {
  if (hub) {
    return "middle";
  }

  return left ? "end" : "start";
};

/** Solid: the hub at rest, the selected node when one is selected. */
const solid = (hub: boolean, step: Step | null) =>
  step === null ? hub : step === 0;

/** At rest the hub is solid and satellites hollow; selected, steps tone the rings. */
const nodeLook = (hub: boolean, step: Step | null) => {
  if (step === null) {
    return hub ? "fill-hero" : "fill-paper stroke-l3";
  }

  return step === 0 ? STEP_FILL[0] : `fill-paper ${STEP_STROKE[step]}`;
};

const ForceDot = ({
  n,
  at,
  r,
  left,
  step,
  grabbing,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: DotProps) => (
  <g
    className={`${grabbing ? "cursor-grabbing" : "cursor-grab"} ${step === null ? "" : stepFade(step)}`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    onPointerCancel={onPointerUp}
  >
    <HitCircle cx={at.x} cy={at.y} r={Math.max(r + 6, REACH.touch)} />
    {/* The hub is the one solid node; satellites are hollow rings. */}
    <circle
      className={nodeLook(n.hub, step)}
      cx={at.x}
      cy={at.y}
      r={solid(n.hub, step) ? r : r - 0.75}
      strokeWidth={solid(n.hub, step) ? undefined : 1.5}
    />
    {/* The hub carries its name inside; satellites beside them. The selected node's name is in its caption. */}
    <Label
      anchor={labelAnchor(n.hub, left)}
      className={`pointer-events-none ${solid(n.hub, step) ? "fill-paper" : ""} ${step === 0 ? "opacity-0" : ""}`}
      dy="0.35em"
      halo={!n.hub}
      muted={!n.hub}
      voice="label"
      x={labelX(n.hub, left, at.x, r)}
      y={at.y}
    >
      {n.datum.id}
    </Label>
  </g>
);

/** A node captioned at rest, and what its caption says. */
interface Captioned {
  id: string | null;
  note: string;
}

/** How far a node and its name reach left and right of its centre. */
const reach = (n: SimNode, scale: number, caption: Captioned) => {
  const r = n.r * scale;

  // The preselected node carries its reach beside it, wider than its name.
  const text = Math.max(
    textWidth(n.datum.id, "t-label"),
    n.datum.id === caption.id ? textWidth(caption.note, "t-axis") : 0
  );

  const name = n.hub ? 0 : LABEL_GAP + text;
  const left = labelLeft(n);

  return { left: r + (left ? name : 0), right: r + (left ? 0 : name) };
};

/** The shift that centres the nodes and their names on x = 0. */
const centring = (
  nodes: SimNode[],
  scale: number,
  at: (n: SimNode) => number,
  caption: Captioned
) => {
  let min = Infinity;
  let max = -Infinity;

  for (const n of nodes) {
    const { left, right } = reach(n, scale, caption);
    min = Math.min(min, at(n) - left);
    max = Math.max(max, at(n) + right);
  }

  return -(min + max) / 2;
};

/** The chart's accessible name: the hub and every satellite with its flow. */
const describe = (
  graph: Graph,
  format: (v: number) => string,
  print: boolean
) => {
  const hub = graph.nodes.find((n) => n.hub);

  const rest = graph.nodes.flatMap((n) =>
    n.hub ? [] : [`${n.datum.id} ${format(n.datum.value)}`]
  );

  return `${hub?.datum.id ?? "Hub"} linked to ${graph.nodes.length - 1} nodes: ${rest.join(", ")}.${print ? "" : " Drag a node to move it."}`;
};

/** The node under a point, or within `within` px of its edge, as the graph is drawn. */
const pickAt = (
  graph: Graph,
  place: (n: SimNode) => { x: number; y: number },
  scale: number,
  at: { within: number; x: number; y: number }
) =>
  graph.nodes[
    pickNode(
      graph.nodes.map((n) => ({ ...place(n), r: n.r * scale })),
      at.x,
      at.y,
      at.within
    )
  ]?.datum.id ?? null;

/** How many links each node stands from the focused one, or null at rest. */
const useSteps = (graph: Graph, focusId: string | null) => {
  const adjacency = useMemo(
    () =>
      adjacencyOf(
        graph.nodes.map((n) => n.datum.id),
        graph.edges.map((e) => ({
          source: e.s.datum.id,
          target: e.t.datum.id,
        }))
      ),
    [graph]
  );

  return useMemo(
    () => (focusId === null ? null : stepsFrom(adjacency, focusId)),
    [adjacency, focusId]
  );
};

interface DragOptions {
  /** Moves a node's pin to the pointer. */
  pin: (n: SimNode, e: PointerEvent<SVGGElement>) => void;
  reduced: boolean;
  redraw: () => void;
  /** The centring shift, frozen while a node is held. */
  shift: number;
  simRef: RefObject<Simulation<SimNode, undefined> | null>;
}

/**
 * Picking a node up, moving it and letting go. The springs run warm while it
 * is held; under reduced motion only the held node moves.
 */
const dragHandlers = (
  n: SimNode,
  o: DragOptions,
  drag: {
    node: SimNode | null;
    set: (node: SimNode | null, held: number | null) => void;
  }
) => ({
  onPointerDown: (e: PointerEvent<SVGGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    o.pin(n, e);
    drag.set(n, o.shift);

    if (!o.reduced) {
      o.simRef.current?.alphaTarget(0.3).restart();
    }
  },
  onPointerMove: (e: PointerEvent<SVGGElement>) => {
    if (drag.node !== n) {
      return;
    }

    o.pin(n, e);

    if (o.reduced) {
      n.x = n.fx ?? n.x;
      n.y = n.fy ?? n.y;
    }

    o.redraw();
  },
  onPointerUp: (e: PointerEvent<SVGGElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    n.fx = n.hub ? 0 : null;
    n.fy = n.hub ? HUB_Y : null;
    drag.set(null, null);

    if (!o.reduced) {
      o.simRef.current?.alphaTarget(0);
    }
  },
});

/** Height of the caption's own block under a phone's graph, px. */
const CAPTION_BLOCK = 40;

/**
 * The selected node's name and reach: beside it, or, where there is a block
 * for it, under the graph with a leader back to the node.
 */
const Caption = (props: {
  block: number;
  floor: number;
  name: string;
  note: string;
  r: number;
  width: number;
  x: number;
  y: number;
}) => {
  if (props.block === 0) {
    return <NodeCaption {...props} />;
  }

  const half = Math.ceil(textWidth(props.note, "t-axis") / 2) + 2;
  const x = clamp(props.x, half, props.width - half);
  const top = props.floor + 12;

  return (
    <g className="pointer-events-none">
      <line
        className="rule"
        x1={props.x}
        x2={x}
        y1={props.y + props.r + 4}
        y2={top - 10}
      />
      <PlacedCaption name={props.name} note={props.note} x={x} y={top} />
    </g>
  );
};

interface CaptionRoom {
  block: number;
  caption: Captioned;
}

/**
 * Room for the preselected node's caption: beside it on a wide plot, and on a
 * phone a block of its own under the graph.
 */
const useCaptionRoom = (
  graph: Parameters<typeof useSteps>[0],
  selected: string | undefined,
  narrow: boolean
): CaptionRoom => {
  const atRest = useSteps(graph, selected ?? null);

  return {
    block: narrow && selected !== undefined ? CAPTION_BLOCK : 0,
    caption: {
      id: narrow ? null : (selected ?? null),
      note: atRest === null ? "" : reachText(atRest),
    },
  };
};

const ForceField = (props: FieldProps) => {
  const { width, height } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const shown = useReveal(wrap);
  const reduced = useReducedMotion();
  const sel = useNodeSelection(props.selected);
  const [dragging, setDragging] = useState<SimNode | null>(null);
  const narrow = width < 460;
  // A wide plot spreads the spokes to use its room.
  const scale = narrow ? 0.78 : clamp(1, width / 480, 1.3);

  const print = useContext(PrintWidth) !== undefined;

  const graph = useMemo(() => {
    const layout = buildGraph(props.nodes, props.links);

    if (print) {
      // Reuse the reduced-motion layout. No effects run on a printed page.
      makeSimulation(layout, scale).tick(320);
    }

    return layout;
  }, [props.nodes, props.links, print, scale]);

  const { redraw, simRef } = useForce(graph, scale, shown, reduced);
  const cx = width / 2;
  const cy = height / 2 - noteSpace(props.note, width - 16, 16) / 2;
  const { block, caption } = useCaptionRoom(graph, props.selected, narrow);

  const clampX = (n: SimNode, x: number) => {
    const { left, right } = reach(n, scale, caption);

    return Math.max(-cx + left, Math.min(cx - right, x));
  };

  const clampY = (y: number, r: number) =>
    Math.max(-cy + r + 8, Math.min(height - cy - r - 8, y));

  // Centre the laid-out graph, names included, in the width. Held still while dragging.
  const [held, setHeld] = useState<number | null>(null);

  const shift =
    held ?? centring(graph.nodes, scale, (n) => clampX(n, n.x ?? 0), caption);

  const place = (n: SimNode) => ({
    x: cx + shift + clampX(n, n.x ?? 0),
    y: cy + clampY(n.y ?? 0, n.r * scale),
  });

  const pin = (n: SimNode, e: PointerEvent<SVGGElement>) => {
    const box = e.currentTarget.ownerSVGElement?.getBoundingClientRect();

    if (box === undefined) {
      return;
    }

    n.fx = clampX(n, e.clientX - box.left - cx - shift);
    n.fy = clampY(e.clientY - box.top - cy, n.r * scale);
  };

  const options = { pin, redraw, reduced, shift, simRef };

  const drag = {
    node: dragging,
    set: (node: SimNode | null, at: number | null) => {
      setDragging(node);
      setHeld(at);
    },
  };

  const focusId = dragging === null ? sel.selected : dragging.datum.id;
  const focus = graph.nodes.find((n) => n.datum.id === focusId) ?? null;

  const steps = useSteps(graph, focusId);

  const bound = sel.bind({
    find: (x, y, within) => pickAt(graph, place, scale, { within, x, y }),
    height: height + block,
    held: dragging === null ? null : dragging.datum.id,
    ids: graph.nodes.map((n) => n.datum.id),
    width,
  });

  return (
    <div ref={wrap} className="relative">
      <ChartSvg
        className={`fade touch-none ${FOCUS_RING}`}
        height={height + block}
        label={describe(graph, props.format, print)}
        leave={bound.leave}
        width={width}
        {...bound.svg}
      >
        <ForceLinks graph={graph} steps={steps} at={place} />
        {graph.nodes.map((n) => (
          <ForceDot
            key={n.datum.id}
            n={n}
            at={place(n)}
            r={n.r * scale}
            left={labelLeft(n)}
            step={steps === null ? null : stepOf(steps, n.datum.id)}
            grabbing={dragging === n}
            {...dragHandlers(n, options, drag)}
          />
        ))}
        {focus === null || steps === null ? null : (
          <Caption
            block={block}
            floor={height}
            name={focus.datum.id}
            note={reachText(steps)}
            r={focus.r * scale}
            width={width}
            x={place(focus).x}
            y={place(focus).y}
          />
        )}
        <FootNote height={height + block} text={props.note} width={width} />
      </ChartSvg>
      {focus === null || !(sel.chosen || dragging !== null) ? null : (
        <Tooltip x={place(focus).x} y={place(focus).y - focus.r * scale - 4}>
          <TipText
            facts={[props.format(focus.datum.value)]}
            lead={focus.datum.id}
          />
        </Tooltip>
      )}
      <NetworkLive
        text={
          focus === null || steps === null
            ? ""
            : `${focus.datum.id}: ${reachText(steps)}`
        }
      />
    </div>
  );
};

/**
 * G11 A hub and its satellites in a d3-force layout, node
 * area = value, each link a bundle of 1–4 hairlines by strength. The hub is
 * the one solid node and its strongest link the one ink bundle; satellites
 * are hollow rings. Hover, tap or arrow to a node and everything fades out
 * from it by links, with its name and reach beside it. Drag a node: the
 * springs pull it back when you let go.
 */
export const ForceGraph = (props: ForceGraphProps) => {
  const height = props.height ?? 440;
  const { links, nodes } = props;
  const format = props.format ?? plain;

  return (
    <Plot>
      {(width) => (
        <ForceField
          selected={props.selected}
          width={width}
          // Narrow plots get a square field no taller than 360, so the graph fills it.
          height={width < 460 ? Math.min(width, 360) : height}
          nodes={nodes}
          links={links}
          format={format}
          note={props.unitNote}
        />
      )}
    </Plot>
  );
};
