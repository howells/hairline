import { hierarchy, pack } from "d3-hierarchy";
import type { HierarchyCircularNode } from "d3-hierarchy";
import { useState } from "react";

import { fmtNumber } from "../../lib/format";
import { Plot, Tooltip } from "../core";
import { TipText } from "../hover";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { PlateLabel, Stipple } from "../texture";
import { paint, useTextureIds } from "../texture-ids";
import { NOTE_LINE, noteLines, sansWidth, stagger } from "../util";
import type { OrgNode } from "./circle-pack.data";

type Circle = HierarchyCircularNode<OrgNode>;

interface Hover {
  key: string;
  name: string;
  value: number;
  x: number;
  y: number;
}

/** A stable key from the path of names down to this circle. */
const keyOf = (n: Circle) =>
  n
    .ancestors()
    .map((a) => a.data.name)
    .join("/");

/** Outer circles lighter, inner ones darker; the hovered circle in ink. */
const strokeOf = (n: Circle, hot: boolean) => {
  if (hot) {
    return "stroke-ink";
  }

  return n.children === undefined ? "stroke-l3" : "stroke-l5";
};

/**
 * The root is open, countries carry an engraved stipple, and counties sit on
 * it as paper discs. Country fills come from the stipple pattern.
 */
const fillOf = (n: Circle) => {
  if (n.depth === 0) {
    return "fill-transparent";
  }

  return n.children === undefined ? "fill-paper" : "";
};

/** Whether a leaf's circle holds its name with room to spare. */
const holdsName = (n: Circle) =>
  sansWidth(n.data.name, 11) + 8 < n.r * 2 && n.r > 13;

/**
 * The leaves too small to name, listed under the circles group by group,
 * largest first.
 */
const companionLines = (
  root: Circle,
  width: number,
  format: (v: number) => string
) =>
  (root.children ?? []).flatMap((group) => {
    const [first, ...rest] = group
      .leaves()
      .flatMap((n) =>
        n === group || holdsName(n)
          ? []
          : [`${n.data.name} ${format(n.value ?? 0)}`]
      );

    if (first === undefined) {
      return [];
    }

    return noteLines(
      [`${group.data.name}: ${first}`, ...rest].join(" · "),
      width - 4
    ).map((text) => ({ id: `${group.data.name}-${text}`, text }));
  });

/** Leaf name, inside its circle, only when it fits with room to spare. */
const LeafLabel = (props: {
  format: (v: number) => string;
  hero: boolean;
  n: Circle;
}) => {
  const { n } = props;

  if (!holdsName(n)) {
    return null;
  }

  if (props.hero) {
    // Two hero plates, name over value, centred on the disc.
    return (
      <g className="fade pointer-events-none" style={stagger(6, "mark")}>
        <PlateLabel
          className="t-label"
          hero
          text={n.data.name}
          x={n.x}
          y={n.y - 7.5}
        />
        <PlateLabel
          hero
          text={props.format(n.value ?? 0)}
          x={n.x}
          y={n.y + 7.5}
        />
      </g>
    );
  }

  return (
    <Label
      anchor="middle"
      className="pointer-events-none"
      middle
      order={6}
      tier="mark"
      voice="axis"
      x={n.x}
      y={n.y}
    >
      {n.data.name}
    </Label>
  );
};

const layout = (data: OrgNode, size: number) =>
  pack<OrgNode>()
    .size([size, size])
    .padding((n) => (n.depth === 0 ? 10 : 4))(
    // The data lists every level largest first, so pack keeps that order.
    hierarchy(data).sum((d) => d.value ?? 0)
  );

interface CirclePackProps {
  data: OrgNode;
  /** How a count prints; a grouped number by default. */
  format?: (v: number) => string;
  /** What is counted, after a number: "towers". */
  noun?: string;
  /** The accessible name. */
  title?: string;
}

/**
 * O9 Circle pack. Groups as stippled hairline circles named on their rims,
 * their members as paper discs on them; the largest member is the only ink
 * mark. Members too small to name are listed underneath. Hover any circle for
 * its count.
 */
export const CirclePack = (props: CirclePackProps) => {
  const { data } = props;
  const [hover, setHover] = useState<Hover | null>(null);
  const stipple = useTextureIds("towers")("stipple");
  const format = props.format ?? fmtNumber;

  const counted = (v: number) =>
    props.noun === undefined ? format(v) : `${format(v)} ${props.noun}`;

  return (
    <Plot
      overlay={
        hover === null ? null : (
          <Tooltip x={hover.x} y={hover.y}>
            <TipText facts={[counted(hover.value)]} lead={hover.name} />
          </Tooltip>
        )
      }
    >
      {(width) => {
        const size = Math.min(width, 460);
        const root = layout(data, size);
        const nodes = root.descendants();
        const leaves = root.leaves();
        let [hero] = leaves;

        for (const n of leaves) {
          if ((n.value ?? 0) > (hero.value ?? 0)) {
            hero = n;
          }
        }

        const dx = Math.round((width - size) / 2);
        const lines = companionLines(root, width, format);
        const listRoom = lines.length === 0 ? 0 : 8 + lines.length * NOTE_LINE;

        const label =
          props.title ??
          `${counted(root.value ?? 0)} in all, by group; most in ${hero.data.name}, ${format(hero.value ?? 0)}`;

        return (
          <ChartSvg
            height={size + listRoom}
            label={label}
            leave={() => {
              setHover(null);
            }}
            width={width}
          >
            <defs>
              <Stipple id={stipple} tone="fill-l4" />
            </defs>
            <g transform={`translate(${dx} 0)`}>
              {nodes.map((n, i) => {
                const key = keyOf(n);
                const isHero = n === hero;

                return (
                  <circle
                    className={`pop transition-tone ${isHero ? "fill-hero" : `${fillOf(n)} ${strokeOf(n, hover?.key === key)}`}`}
                    cx={n.x}
                    cy={n.y}
                    fill={n.depth === 1 ? paint(stipple) : undefined}
                    key={key}
                    onPointerEnter={() => {
                      setHover({
                        key,
                        name: n.data.name,
                        value: n.value ?? 0,
                        x: dx + n.x,
                        y: n.y - n.r - 4,
                      });
                    }}
                    r={n.r - 0.5}
                    strokeWidth={isHero ? 0 : 1}
                    style={stagger(i, "fine")}
                  />
                );
              })}
              {leaves.map((n) => (
                <LeafLabel
                  format={format}
                  hero={n === hero}
                  key={`label-${keyOf(n)}`}
                  n={n}
                />
              ))}
              <g className="pointer-events-none">
                {(root.children ?? [])
                  .filter((n) => n.children !== undefined)
                  .map((n) => (
                    <PlateLabel
                      className="t-label"
                      key={`rim-${keyOf(n)}`}
                      text={n.data.name}
                      x={n.x}
                      y={n.y - n.r}
                    />
                  ))}
              </g>
            </g>
            {lines.map((line, k) => (
              <Label
                anchor="middle"
                key={line.id}
                order={8}
                voice="axis"
                x={width / 2}
                y={size + 8 + (k + 1) * NOTE_LINE - 2}
              >
                {line.text}
              </Label>
            ))}
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
