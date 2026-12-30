import { linkStepOf, reachText, stepsFrom } from "../network-steps";
import { Label } from "../text";
import { CrossHatch, Hatch, PlateLabel } from "../texture";
import { paint } from "../texture-ids";
import { labelAt, labelOnEngraving } from "./force-galaxy-model";
import type {
  Edge,
  EdgeKind,
  Galaxy,
  Handles,
  Star,
  Tone,
} from "./force-galaxy-model";

/** Class names per tone, written out so Tailwind sees them. */
const TONE_CLASS: Record<Tone, { fill: string; stroke: string }> = {
  ink: { fill: "fill-hero", stroke: "stroke-ink" },
  l2: { fill: "fill-l2", stroke: "stroke-l2" },
  l3: { fill: "fill-l3", stroke: "stroke-l3" },
  l4: { fill: "fill-l4", stroke: "stroke-l4" },
  l5: { fill: "fill-l5", stroke: "stroke-l5" },
};

const TONES: Tone[] = ["ink", "l2", "l3", "l4", "l5"];

/** Solid tones per link kind: the service mesh reads first, satellites quietly. */
const EDGE_CLASS: Record<EdgeKind, string> = {
  cross: "stroke-l6",
  mesh: "stroke-l4",
  spoke: "stroke-l5",
};

/** Hub-to-hub traffic in the three line weights: 1px, 1.5px, 2px. */
const MESH_WIDTHS = [1, 1.5, 2];

const edgeWidth = (e: Edge) =>
  e.kind === "mesh"
    ? MESH_WIDTHS[Math.min(MESH_WIDTHS.length, Math.max(1, e.weight)) - 1]
    : 1;

/*
 * Selecting a star sets data-step on it and on what it reaches (0 itself, 1
 * direct, 2 two steps) and data-focus on the root; the browser restyles, React
 * renders nothing. What is further than two steps has no step and fades.
 */
/** A satellite: ink at 0 and 1, mid at 2, the rest back to the paper. */
const STAR_STEP = `transition-opacity group-data-[focus=true]/galaxy:not-data-[step]:opacity-40 group-data-[focus=true]/galaxy:data-[step=0]:fill-hero group-data-[focus=true]/galaxy:data-[step=1]:fill-ink group-data-[focus=true]/galaxy:data-[step=2]:fill-l3`;

/** A hub is engraved: its rule takes the step's tone. */
const HUB_STEP = `transition-opacity group-data-[focus=true]/galaxy:not-data-[step]:opacity-40 group-data-[focus=true]/galaxy:data-[step=0]:fill-hero group-data-[focus=true]/galaxy:data-[step=0]:stroke-ink group-data-[focus=true]/galaxy:data-[step=1]:stroke-ink group-data-[focus=true]/galaxy:data-[step=2]:stroke-l3`;

/** A hub's name: faded with the rest, and left to the caption when selected. */
const NAME_STEP = `transition-opacity group-data-[focus=true]/galaxy:not-data-[step]:opacity-40 group-data-[focus=true]/galaxy:data-[step=0]:opacity-0`;
const EDGE_STEP = `transition-tone group-data-[focus=true]/galaxy:not-data-[step]:opacity-10 group-data-[focus=true]/galaxy:data-[step=1]:stroke-ink group-data-[focus=true]/galaxy:data-[step=2]:stroke-l5`;

/** Hub textures: each tone hatched on paper; the hero crosshatched in ink. */
export const HubDefs = (props: { pid: string }) => (
  <defs>
    {TONES.map((t) =>
      t === "ink" ? (
        <CrossHatch
          id={`${props.pid}-${t}`}
          key={t}
          tone={TONE_CLASS[t].fill}
        />
      ) : (
        <Hatch id={`${props.pid}-${t}`} key={t} tone={TONE_CLASS[t].fill} />
      )
    )}
  </defs>
);

/** Hubs: engraved fill inside a 1px rule (ink for the hero). Satellites: solid. */
const starPaint = (s: Star, pid: string) =>
  s.hub
    ? {
        className: s.tone === "ink" ? "stroke-ink" : "stroke-l4",
        fill: paint(`${pid}-${s.tone}`),
        strokeWidth: 1,
      }
    : {
        className: TONE_CLASS[s.tone].fill,
        fill: undefined,
        strokeWidth: undefined,
      };

const HubLabels = ({
  galaxy,
  handles,
  steps,
}: {
  galaxy: Galaxy;
  handles: Handles;
  steps?: ReturnType<typeof stepsFrom>;
}) => (
  <g className="pointer-events-none">
    {[...galaxy.rings.values()].map((ring) => {
      const spot = labelAt(galaxy, ring);

      // On another hub's engraving the name sits on a plate; elsewhere,
      // over lines and satellites, on its halo. drawGalaxy keeps both the
      // position and the choice current as hubs move.
      return (
        <g
          className={`group/hub ${NAME_STEP}`}
          data-plate={String(labelOnEngraving(galaxy, ring, spot))}
          data-step={steps?.get(ring.hub.id)}
          key={ring.hub.id}
          ref={(el) => {
            if (el === null) {
              handles.labels.delete(ring.hub.id);
            } else {
              handles.labels.set(ring.hub.id, el);
            }
          }}
          transform={`translate(${Math.round(spot.x)} ${Math.round(spot.y)})`}
        >
          <g className="hidden group-data-[plate=true]/hub:inline">
            <PlateLabel className="t-label" text={ring.hub.id} x={0} y={0} />
          </g>
          <Label
            anchor="middle"
            className="group-data-[plate=true]/hub:hidden"
            dy="0.35em"
            voice="label"
          >
            {ring.hub.id}
          </Label>
        </g>
      );
    })}
  </g>
);

export const GalaxyMarks = (props: {
  galaxy: Galaxy;
  handles: Handles;
  pid: string;
  selection?: string;
}) => {
  const { galaxy, handles, pid, selection } = props;

  // Interactive focus is applied directly to the DOM. The printed chart
  // has no effects, so set the very same graph distances in the initial SVG.
  const steps =
    selection === undefined
      ? undefined
      : stepsFrom(galaxy.neighbours, selection);

  const edgeStep = (edge: Edge) => {
    const step =
      steps === undefined ? 3 : linkStepOf(steps, edge.a.id, edge.b.id);

    return step < 3 ? step : undefined;
  };

  return (
    <>
      <g>
        {galaxy.edges.map((e) => (
          <line
            className={`${EDGE_CLASS[e.kind]} ${EDGE_STEP}`}
            data-step={edgeStep(e)}
            key={e.id}
            ref={(el) => {
              if (el === null) {
                handles.edges.delete(e.id);
              } else {
                handles.edges.set(e.id, el);
              }
            }}
            strokeLinecap="round"
            strokeWidth={edgeWidth(e)}
            x1={e.a.x}
            x2={e.b.x}
            y1={e.a.y}
            y2={e.b.y}
          />
        ))}
      </g>
      <g>
        {galaxy.stars.map((s) => {
          const look = starPaint(s, pid);

          return (
            <circle
              className={`cursor-grab touch-none ${look.className} ${s.hub ? HUB_STEP : STAR_STEP}`}
              cx={s.x}
              cy={s.y}
              data-id={s.id}
              data-step={steps?.get(s.id)}
              fill={
                selection !== undefined &&
                s.hub &&
                s.tone === "ink" &&
                s.id !== selection
                  ? paint(`${pid}-l3`)
                  : look.fill
              }
              key={s.id}
              r={s.r}
              ref={(el) => {
                if (el === null) {
                  handles.stars.delete(s.id);
                } else {
                  handles.stars.set(s.id, el);
                }
              }}
              strokeWidth={look.strokeWidth}
            />
          );
        })}
      </g>
      <HubLabels galaxy={galaxy} handles={handles} steps={steps} />
      {steps === undefined ? null : (
        <g transform={`translate(${galaxy.width / 2} ${galaxy.floor + 18})`}>
          <Label voice="label" anchor="middle" y={-1}>
            {selection}
          </Label>
          <Label muted voice="axis" anchor="middle" y={12}>
            {reachText(steps)}
          </Label>
        </g>
      )}
      <g
        className="pointer-events-none"
        ref={(el) => {
          if (el === null) {
            handles.caption.delete("root");
          } else {
            handles.caption.set("root", el);
          }
        }}
        visibility="hidden"
      >
        <line className="rule" />
        <Label voice="label" y={-1} />
        <Label muted voice="axis" y={12} />
      </g>
    </>
  );
};
