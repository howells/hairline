import { fmtInt } from "../../lib/format";
import type { NoteProps } from "../../schema/options";
import { Plot, Tooltip } from "../core";
import { useHover } from "../hooks";
import { DimGroup, HitCircle, TipText } from "../hover";
import { Dot, Ring } from "../markers";
import { DOT } from "../marks";
import { FootNote } from "../plot-note";
import { ChartSvg } from "../svg";
import { Label } from "../text";
import { clamp, noteSpace, sansWidth, stagger, sum } from "../util";
import type {
  ClusterDatum,
  ClusterField as ClusterFieldData,
} from "./cluster-field.data";

interface ClusterFieldProps extends NoteProps {
  data: ClusterFieldData;
  /** The drawing's accessible title. */
  title?: string;
  /** Noun for one member, e.g. "variety". */
  noun?: string;
  /** Plural of `noun`, e.g. "varieties". */
  nouns?: string;
  /** Unit of a member's size, e.g. "ha". */
  sizeNoun?: string;
  /** Defaults to a height that fits the poster at the measured width. */
  height?: number;
}

interface PlacedCluster {
  cluster: ClusterDatum;
  core: boolean;
  R: number;
  x: number;
  y: number;
}

interface FieldLayout {
  height: number;
  placed: PlacedCluster[];
  /** Dot scale, so small screens get smaller members. */
  s: number;
}

/** Hub radius in frame units: the core is fixed, islands grow with members. */
const frameR = (cluster: ClusterDatum, core: boolean) =>
  core ? 150 : 14 + 7 * Math.sqrt(cluster.members.length);

/** Room above the highest hub and below the lowest for a label. */
const LABEL_ROOM = 34;

/** The core's caption stands this far along its leader from the hub, px. */
const CAPTION_AT = 30;

/**
 * The hubs at their frame positions, the frame cropped to the hubs (labels
 * included) and scaled to the width.
 */
const fieldLayout = (
  width: number,
  clusters: ClusterDatum[],
  coreId: string
): FieldLayout => {
  const hubs = clusters.map((cluster, k) => {
    const core = cluster.id === coreId;
    const [fx, fy] = cluster.at ?? [k * 120, 0];

    return { cluster, core, fx, fy, r: frameR(cluster, core) };
  });

  // Labels are wider than small islands, and don't scale with the frame: each
  // hub reaches its island's radius (plus a dot) or half its label, and the
  // scale is the one at which the widest reach fills the width.
  const half = hubs.map(
    (h) => sansWidth(`${h.cluster.label} · ${h.cluster.members.length}`, 11) / 2
  );

  const reachAt = (s: number) => {
    const ends = hubs.map((h, k) => Math.max(h.r * s + 4, half[k]));

    return {
      hi: Math.max(...hubs.map((h, k) => h.fx * s + ends[k])),
      lo: Math.min(...hubs.map((h, k) => h.fx * s - ends[k])),
    };
  };

  let [sLo, sHi] = [0.01, 8];

  for (let i = 0; i < 40; i += 1) {
    const mid = (sLo + sHi) / 2;
    const span = reachAt(mid);

    if (span.hi - span.lo > width) {
      sHi = mid;
    } else {
      sLo = mid;
    }
  }

  const s = sLo;
  const { lo } = reachAt(s);
  const y0 = Math.min(...hubs.map((h) => h.fy - h.r));
  const y1 = Math.max(...hubs.map((h) => h.fy + h.r));

  const placed = hubs.map((h) => ({
    R: h.r * s,
    cluster: h.cluster,
    core: h.core,
    x: h.fx * s - lo,
    y: (h.fy - y0) * s + LABEL_ROOM,
  }));

  return {
    height: Math.round((y1 - y0) * s + 2 * LABEL_ROOM),
    placed,
    s,
  };
};

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * The step through n even angular slots nearest the golden fraction, so
 * consecutive members land far apart and every slot is used exactly once.
 */
const goldenStep = (n: number) => {
  const target = Math.round(n * (1 - 2 / (1 + Math.sqrt(5))));

  const candidates = Array.from({ length: n }, (_, k) => k + 1).filter(
    (k) => gcd(k, n) === 1
  );

  return (
    candidates.toSorted(
      (a, b) => Math.abs(a - target) - Math.abs(b - target)
    )[0] ?? 1
  );
};

/**
 * Member positions, a sunflower on an exact angular grid: n spokes at an
 * even 360/n pitch, visited in golden order, each reaching out by the square
 * root of its turn so the field fills evenly. No jitter.
 */
const members = (p: PlacedCluster) => {
  const n = p.cluster.members.length;
  const step = goldenStep(n);
  const inner = p.core ? 0.28 : 0.38;

  return p.cluster.members.map((size, k) => {
    const a = (((k * step) % n) / n) * 2 * Math.PI;
    const d = p.R * (inner + (1 - inner) * Math.sqrt((k + 0.5) / n));

    return {
      id: `${p.cluster.id}-${k}`,
      k,
      size,
      x: p.x + Math.sin(a) * d,
      y: p.y - Math.cos(a) * d,
    };
  });
};

/**
 * The core's caption beside its own hub, on a short leader that runs out
 * through the gap between two spokes nearest to due right.
 */
const CoreCaption = ({ p }: { p: PlacedCluster }) => {
  const n = p.cluster.members.length;
  const gap = (Math.round((n * 90) / 360 - 0.5) + 0.5) * (360 / n);
  const a = (gap * Math.PI) / 180;
  const x = p.x + Math.sin(a) * CAPTION_AT;
  const y = p.y - Math.cos(a) * CAPTION_AT;

  return (
    <g className="fade">
      <line
        className="rule shape-smooth"
        x1={p.x + Math.sin(a) * (DOT.lg + 3)}
        x2={x - 3}
        y1={p.y - Math.cos(a) * (DOT.lg + 3)}
        y2={y}
      />
      <Label middle voice="label" x={x} y={y}>
        {p.cluster.label} · {n}
      </Label>
    </g>
  );
};

/** A satellite's caption: under its island, or over it when every link leaves downward. */
const Caption = ({ above, p }: { above: boolean; p: PlacedCluster }) => (
  <Label
    anchor="middle"
    className="fade"
    muted
    voice="label"
    x={p.x}
    y={above ? p.y - p.R - 12 : p.y + p.R + 22}
  >
    {p.cluster.label} · {p.cluster.members.length}
  </Label>
);

/** True when the cluster has links and every one leads to a lower hub. */
const linksOnlyDown = (
  p: PlacedCluster,
  links: [string, string][],
  placed: PlacedCluster[]
) => {
  const others = links.flatMap(([a, b]) => {
    if (a === p.cluster.id) {
      return [b];
    }

    return b === p.cluster.id ? [a] : [];
  });

  return (
    others.length > 0 &&
    others.every((id) => placed.some((q) => q.cluster.id === id && q.y > p.y))
  );
};

interface ClusterProps {
  /** The caption sits over the island, clear of its links. */
  above: boolean;
  dim: boolean;
  /** The largest member's size anywhere: the biggest dot. */
  maxSize: number;
  onEnter: () => void;
  p: PlacedCluster;
  s: number;
}

const Cluster = (props: ClusterProps) => {
  const { p } = props;
  const dotScale = clamp(props.s + 0.25, 0.7, 1.2);

  return (
    <DimGroup dim={props.dim} onPointerEnter={props.onEnter}>
      <HitCircle cx={p.x} cy={p.y} r={p.R} />
      {members(p).map((m) => (
        <g key={m.id}>
          <line
            className="draw stroke-l6"
            pathLength={1}
            strokeWidth={1}
            style={stagger(m.k, "dense")}
            x1={p.x}
            x2={m.x}
            y1={p.y}
            y2={m.y}
          />
          <circle
            className={`pop ${p.core ? "fill-l3" : "fill-l4"}`}
            cx={m.x}
            cy={m.y}
            r={(0.9 + 2.25 * Math.sqrt(m.size / props.maxSize)) * dotScale}
            style={stagger(m.k, "dense")}
          />
        </g>
      ))}
      {p.core ? (
        <Dot className="pop fill-hero" cx={p.x} cy={p.y} size="lg" />
      ) : (
        <Ring className="pop stroke-l2" cx={p.x} cy={p.y} size="sm" />
      )}
      {p.core ? <CoreCaption p={p} /> : <Caption above={props.above} p={p} />}
    </DimGroup>
  );
};

/** Pale arcs between hubs: cross-contribution, drawn under everything. */
const Paths = (props: {
  links: [string, string][];
  placed: PlacedCluster[];
}) => {
  const byId = new Map(props.placed.map((p) => [p.cluster.id, p]));

  return (
    <g className="fade">
      {props.links.map(([from, to]) => {
        const a = byId.get(from);
        const b = byId.get(to);

        if (a === undefined || b === undefined) {
          return null;
        }

        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const cx = mx - (b.y - a.y) * 0.12;
        const cy = my + (b.x - a.x) * 0.12;

        return (
          <path
            className="stroke-l6"
            d={`M${a.x},${a.y}Q${cx},${cy} ${b.x},${b.y}`}
            fill="none"
            key={`${from}-${to}`}
            strokeWidth={1.5}
          />
        );
      })}
    </g>
  );
};

/**
 * L6 Grape families. A core-plus-satellites network: a big core
 * cluster with radial spokes, satellite islands around hollow hubs, and pale
 * arcs between them. Spokes sit at an even angular pitch around each hub.
 * Hovering a cluster names it, with its members and their total size.
 */
export const ClusterField = (props: ClusterFieldProps) => {
  const { data } = props;

  const core = data.clusters
    .toSorted((a, b) => b.members.length - a.members.length)
    .at(0);

  const coreId = core === undefined ? "" : core.id;
  const noun = props.noun ?? "member";
  const nouns = props.nouns ?? `${noun}s`;
  const maxSize = Math.max(1, ...data.clusters.flatMap((c) => c.members));
  const hover = useHover<string>();

  const tipCluster =
    hover.key === null
      ? undefined
      : data.clusters.find((c) => c.id === hover.key);

  return (
    <Plot
      overlay={
        hover.at === null || tipCluster === undefined ? null : (
          <Tooltip x={hover.at.x} y={hover.at.y}>
            <TipText
              facts={[
                `${tipCluster.members.length} ${tipCluster.members.length === 1 ? noun : nouns}`,
                [fmtInt(sum(tipCluster.members)), props.sizeNoun]
                  .filter(Boolean)
                  .join(" "),
              ]}
              lead={tipCluster.label}
            />
          </Tooltip>
        )
      }
    >
      {(width) => {
        const layout = fieldLayout(width, data.clusters, coreId);

        const height =
          props.height ??
          layout.height + noteSpace(props.unitNote, width - 16, 24);

        return (
          <ChartSvg
            height={height}
            label={`${data.clusters.length} clusters: ${data.clusters.map((c) => `${c.label} ${c.members.length}`).join(", ")}`}
            leave={hover.clear}
            title={props.title ?? "A core cluster with satellite islands"}
            width={width}
          >
            <Paths links={data.links} placed={layout.placed} />
            {layout.placed.map((p) => (
              <Cluster
                above={linksOnlyDown(p, data.links, layout.placed)}
                dim={hover.dim(p.cluster.id)}
                key={p.cluster.id}
                maxSize={maxSize}
                onEnter={hover.enter(p.cluster.id, p.x, p.y - p.R - 4)}
                p={p}
                s={layout.s}
              />
            ))}
            <FootNote height={height} text={props.unitNote} width={width} />
          </ChartSvg>
        );
      }}
    </Plot>
  );
};
