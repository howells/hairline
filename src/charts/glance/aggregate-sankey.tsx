import { sankey, sankeyLinkHorizontal } from "d3-sankey";
import type { SankeyGraph, SankeyNode } from "d3-sankey";
import { useState } from "react";

import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { FlowGradient } from "../flow";
import { useSvgId } from "../hooks";
import { DimGroup, TipText } from "../hover";
import { FootNote } from "../plot-note";
import { flowClass } from "../roles";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { paint } from "../texture-ids";
import { noteSpace, ranks, stagger, wrapWords } from "../util";
import type { AggregateSankeyData, SankeyFlow } from "./aggregate-sankey.data";
import { plain, textWidth } from "./util-a";

interface AggregateSankeyProps extends NoteProps {
  data: AggregateSankeyData;
  height?: number;
  format?: (v: number) => string;
  /** Unit noun for the tooltip. */
  unit?: string;
  /** Source label to keep in the hero colour. */
  highlight?: string;
  /**
   * Print each node's total beside its name and in its tooltip. Default
   * true. Set false when the flows drawn are not all the flows, as when small
   * ones are withheld, so a node's sum would be a total nobody measured.
   */
  totals?: boolean;
  /** Responsive mode only: the width of the first render, before measuring. */
  initialWidth?: number;
  /** Fixed width in px. Giving it turns measuring off. */
  width?: number;
}

interface NodeExtra {
  id: string;
  index: number;
  name: string;
  side: "source" | "target";
}

interface LinkExtra {
  from: string;
  to: string;
}

/** What the pointer is on: a node (by name) or a flow (by index). */
interface Focus {
  flow: number | null;
  node: string | null;
  x: number;
}

type Graph = SankeyGraph<NodeExtra, LinkExtra>;

const whole = (v: number) => plain(Math.round(v));

/** A band kept above the flows for the tip, so it never hides a route. */
const READOUT = { narrow: 52, wide: 44 };

/** Room over a phone's node for its label. */
const HEAD_ROOM = 16;

/** Node bar to label, and label to the svg edge. */
const LABEL_GAP = 12;
const LABEL_EDGE = 4;
const LABEL_LINE = 13;

/** Width of a node label in the label role, measured. */
const labelWidth = (text: string) => textWidth(text, "t-label");

interface Margins {
  left: number;
  right: number;
  /** Source label lines by name: "NAME · VALUE", or the name wrapped over the value. */
  sourceLines: Map<string, string[]>;
}

/**
 * Side margins sized from the labels: never less than the defaults (128 and
 * 92, or 84 and 52 narrow), and grown to fit the longest name, with the same
 * spare room on both sides. Source labels
 * that would take more than ~40% of the width wrap, the value on its own line.
 */
const labelMargins = (
  data: AggregateSankeyData,
  width: number,
  narrow: boolean,
  valueOf: (name: string) => string
): Margins => {
  // A phone sets each label over its node, so the flows take the width.
  if (narrow) {
    return { left: 0, right: 0, sourceLines: new Map() };
  }

  const cap = Math.max(128, width * 0.4);
  const room = cap - LABEL_GAP - LABEL_EDGE;

  const sourceLines = new Map(
    data.sources.map((name) => {
      const value = valueOf(name);
      const full = value === "" ? name : `${name} · ${value}`;

      const lines =
        labelWidth(full) <= room
          ? [full]
          : [
              ...wrapWords(name, room, labelWidth),
              ...(value === "" ? [] : [value]),
            ];

      return [name, lines] as const;
    })
  );

  const widest = Math.max(
    0,
    ...[...sourceLines.values()].flat().map((l) => labelWidth(l))
  );

  // Target labels carry their total inline: "Free 55".
  const widestTarget = Math.max(
    0,
    ...data.targets.map(
      (t) => labelWidth(valueOf(t) === "" ? t : `${t} ${valueOf(t)}`) + 6
    )
  );

  // Each side needs its labels; any spare room is split so the ink is centred.
  const needLeft = Math.ceil(widest) + LABEL_GAP + LABEL_EDGE;
  const needRight = Math.ceil(widestTarget) + LABEL_GAP + LABEL_EDGE;

  const spare = Math.max(0, 128 - needLeft, 92 - needRight);

  return {
    left: needLeft + spare,
    right: needRight + spare,
    sourceLines,
  };
};

const layoutGraph = (
  data: AggregateSankeyData,
  width: number,
  height: number,
  narrow: boolean,
  bottom: number,
  margins: Margins
): Graph => {
  const m = {
    left: margins.left,
    right: margins.right,
    top: narrow ? READOUT.narrow + HEAD_ROOM : READOUT.wide,
  };

  const nodes: NodeExtra[] = [
    ...data.sources.map((name, index) => ({
      id: `s:${name}`,
      index,
      name,
      side: "source" as const,
    })),
    ...data.targets.map((name, index) => ({
      id: `t:${name}`,
      index,
      name,
      side: "target" as const,
    })),
  ];

  const links = data.flows.map((f) => ({
    from: f.from,
    source: `s:${f.from}`,
    target: `t:${f.to}`,
    to: f.to,
    value: f.value,
  }));

  return sankey<NodeExtra, LinkExtra>()
    .nodeId((d) => d.id)
    .nodeWidth(narrow ? 10 : 15)
    .nodePadding(narrow ? HEAD_ROOM + 8 : 16)
    .nodeSort((a, b) => a.index - b.index)
    .extent([
      [m.left, m.top],
      [width - m.right, height - bottom],
    ])({ links, nodes });
};

const isLit = (focus: Focus | null, f: SankeyFlow, k: number) => {
  if (focus === null) {
    return true;
  }

  if (focus.flow !== null) {
    return focus.flow === k;
  }

  return f.from === focus.node || f.to === focus.node;
};

const nodeLit = (
  focus: Focus | null,
  data: AggregateSankeyData,
  name: string
) => {
  if (focus === null || focus.node === name) {
    return true;
  }

  if (focus.flow === null) {
    return false;
  }

  const flow = data.flows[focus.flow];

  return flow.from === name || flow.to === name;
};

interface RibbonsProps {
  data: AggregateSankeyData;
  focus: Focus | null;
  /** The id each flow's gradient takes, by the flow's place in the data. */
  flowId: (k: number) => string;
  graph: Graph;
  /** The source whose flows lead while nothing is hovered. */
  heroSource: string;
  midX: number;
  onFocus: (focus: Focus) => void;
}

/** The x of a node's right (`x1`) or left (`x0`) edge, by its id. */
const edgeOf = (graph: Graph, id: string, edge: "x0" | "x1") => {
  const x = graph.nodes.find((n) => n.id === id)?.[edge];

  if (x === undefined) {
    throw new Error(`The sankey has no node ${id}`);
  }

  return x;
};

/** Whether a flow leads: the hovered one's, or the hero source's at rest. */
const leads = (p: RibbonsProps, from: string, k: number) =>
  p.focus === null ? from === p.heroSource : isLit(p.focus, p.data.flows[k], k);

/**
 * One ribbon per flow, its width the amount, painted with a gradient of the
 * ink from its source node to its target node, so the direction reads. The
 * flows that lead (the hero source's at rest, the traced ones on hover) are
 * drawn as they are and the rest pushed back; the leading ones sit on top.
 */
const Ribbons = (p: RibbonsProps) => {
  const ribbon = sankeyLinkHorizontal<NodeExtra, LinkExtra>();

  const order = p.graph.links
    .map((l, k) => ({ k, l, lead: leads(p, l.from, k) }))
    .toSorted((a, b) => Number(a.lead) - Number(b.lead));

  return (
    <g>
      {order.map(({ l, k, lead }) => (
        <path
          key={`${l.from}-${l.to}`}
          className={`draw fill-none ${flowClass(lead)}`}
          d={ribbon(l) ?? ""}
          onPointerEnter={() => {
            p.onFocus({ flow: k, node: null, x: p.midX });
          }}
          pathLength={1}
          stroke={paint(p.flowId(k))}
          strokeWidth={Math.max(1, l.width ?? 1)}
          style={stagger(k, "mark")}
        />
      ))}
    </g>
  );
};

interface NodeProps {
  fill: string;
  i: number;
  /** Source label lines; the last is the value when the label wraps. */
  lines: string[];
  lit: boolean;
  /** Set the label over the node: a phone has no room beside it. */
  over: boolean;
  node: SankeyNode<NodeExtra, LinkExtra>;
  onEnter: (focus: Focus) => void;
  valueText: string;
}

interface SourceLabelProps {
  lines: string[];
  name: string;
  valueText: string;
  x: number;
  y: number;
}

/** "Name · value" right-aligned to the bar, or the name wrapped over the value. */
const SourceLabel = (p: SourceLabelProps) => {
  if (p.lines.length === 1) {
    return (
      <Label anchor="end" dy="0.36em" voice="label" x={p.x} y={p.y}>
        {p.name}
        {p.valueText === "" ? null : (
          <tspan className="fill-muted"> · {p.valueText}</tspan>
        )}
      </Label>
    );
  }

  return (
    <Label
      anchor="end"
      voice="label"
      y={p.y - ((p.lines.length - 1) * LABEL_LINE) / 2}
    >
      {p.lines.map((line, k) => (
        <tspan
          className={
            p.valueText !== "" && k === p.lines.length - 1
              ? "fill-muted"
              : undefined
          }
          dy={k === 0 ? "0.36em" : LABEL_LINE}
          key={`${p.name}-${line}`}
          x={p.x}
        >
          {line}
        </tspan>
      ))}
    </Label>
  );
};

/** Beside its bar, or over it: "name · value" for a source, "name value" for a target. */
const NodeLabel = (p: NodeProps & { x0: number; x1: number; y: number }) => {
  const source = p.node.side === "source";

  if (source && !p.over) {
    return (
      <SourceLabel
        lines={p.lines}
        name={p.node.name}
        valueText={p.valueText}
        x={p.x0 - LABEL_GAP}
        y={p.y}
      />
    );
  }

  const beside = p.x1 + LABEL_GAP;
  const over = source ? p.x0 : p.x1;

  return (
    <Label
      anchor={p.over && !source ? "end" : "start"}
      dy="0.36em"
      voice="label"
      x={p.over ? over : beside}
      y={p.y}
    >
      {p.node.name}
      {p.valueText === "" ? null : (
        <tspan className="t-value" dx={6}>
          {p.valueText}
        </tspan>
      )}
    </Label>
  );
};

/** A node bar plus its label. */
const NodeMark = (p: NodeProps) => {
  const x0 = p.node.x0 ?? 0;
  const x1 = p.node.x1 ?? 0;
  const y0 = p.node.y0 ?? 0;
  const y1 = p.node.y1 ?? 0;
  const mid = (y0 + y1) / 2;

  return (
    <DimGroup
      dim={!p.lit}
      onPointerEnter={() => {
        p.onEnter({
          flow: null,
          node: p.node.name,
          x: (x0 + x1) / 2,
        });
      }}
    >
      <rect
        className={`grow-y ${p.fill}`}
        style={stagger(p.i, "mark")}
        x={x0}
        y={y0}
        width={Math.round(x1 - x0)}
        height={Math.max(2, Math.round(y1 - y0) - 1)}
        rx={2}
      />
      <NodeLabel {...p} x0={x0} x1={x1} y={p.over ? y0 - 9 : mid} />
    </DimGroup>
  );
};

/**
 * G22 Two columns: sources on the left, destinations on
 * the right; ribbon width = amount. Every ribbon is a gradient of the ink,
 * dark at its source and fading to its target, so direction reads without
 * arrows; the biggest source (or the highlight) is the one ink node and its
 * ribbons are drawn in full while the rest sit pale. Target totals sit
 * inline with their names. Hover a node or a ribbon to trace it: its flows
 * lead.
 */
export const AggregateSankey = (props: AggregateSankeyProps) => {
  const { data } = props;
  const height = props.height ?? 420;
  const format = props.format ?? whole;
  const { unit } = props;

  const amount = (v: number) =>
    unit === undefined ? format(v) : `${format(v)} ${unit}`;

  const totals = props.totals ?? true;
  const [focus, setFocus] = useState<Focus | null>(null);

  const srcRank = ranks(
    data.sources.map((s) =>
      data.flows.filter((f) => f.from === s).reduce((a, f) => a + f.value, 0)
    )
  );

  const flow = useSvgId("flow");
  const heroSource = props.highlight ?? data.sources[srcRank.indexOf(0)] ?? "";

  const nodeFill = (n: { name: string; side: "source" | "target" }) => {
    if (n.side === "target") {
      return "fill-l4";
    }

    return n.name === heroSource ? "fill-hero" : "fill-l3";
  };

  const total = (name: string) =>
    data.flows
      .filter((f) => f.from === name || f.to === name)
      .reduce((a, f) => a + f.value, 0);

  const label = `Flows from ${data.sources.join(", ")} into ${data.targets.join(", ")}`;

  return (
    <Plot
      initialWidth={props.initialWidth}
      width={props.width}
      overlay={
        focus === null ? null : (
          <Tooltip x={focus.x} y={READOUT.wide - 2}>
            {focus.flow === null ? (
              <TipText
                facts={totals ? [amount(total(focus.node ?? ""))] : []}
                lead={focus.node ?? ""}
              />
            ) : (
              <TipText
                facts={[amount(data.flows[focus.flow].value)]}
                lead={`${data.flows[focus.flow].from} → ${data.flows[focus.flow].to}`}
              />
            )}
          </Tooltip>
        )
      }
    >
      {(width) => {
        const narrow = width < 480;
        const bottom = 8 + noteSpace(props.unitNote, width - 16, 32);

        const margins = labelMargins(data, width, narrow, (name) =>
          totals ? format(total(name)) : ""
        );

        const graph = layoutGraph(data, width, height, narrow, bottom, margins);

        return (
          <ChartSvg
            height={height}
            label={label}
            leave={() => {
              setFocus(null);
            }}
            width={width}
          >
            <defs>
              {graph.links.map((l, k) => (
                <FlowGradient
                  id={`${flow}-${k}`}
                  key={`${l.from}-${l.to}`}
                  start={{
                    x: edgeOf(graph, `s:${l.from}`, "x1"),
                    y: l.y0 ?? 0,
                  }}
                  end={{ x: edgeOf(graph, `t:${l.to}`, "x0"), y: l.y1 ?? 0 }}
                />
              ))}
            </defs>
            <Ribbons
              data={data}
              flowId={(k) => `${flow}-${k}`}
              focus={focus}
              graph={graph}
              heroSource={heroSource}
              midX={width / 2}
              onFocus={setFocus}
            />
            {graph.nodes.map((n, i) => (
              <NodeMark
                key={n.id}
                fill={nodeFill(n)}
                i={i}
                lines={margins.sourceLines.get(n.name) ?? []}
                lit={nodeLit(focus, data, n.name)}
                over={narrow}
                node={n}
                onEnter={setFocus}
                valueText={totals ? format(n.value ?? 0) : ""}
              />
            ))}
            <FootNote height={height} text={props.unitNote} width={width} />
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
