/**
 * The choropleth's key row: one swatch per shade step, each on a 44px touch
 * target that isolates its step on hover, and the step fills they share with
 * the map.
 */
import { DimGroup, HitRect } from "../hover";
import { KEY } from "../marks";
import { Label } from "../text";
import { KeySwatch } from "../texture";
import { HIT } from "./legend-rows";
import type { Key } from "./legend-rows";
import { stepFill } from "./step-fill";

/** Side of a key swatch (KeySwatch), and the gap before its label. */
const SWATCH = KEY.swatch;
const SWATCH_GAP = KEY.gap;

interface LegendProps {
  keys: Key[];
  active: number | null;
  pid: string;
  onStep: (bin: number | null) => void;
  width: number;
  y: number;
}

/** One key with its 44px pointer target; hovering it isolates its step. */
const LegendKey = (props: {
  active: number | null;
  k: Key;
  onStep: (bin: number | null) => void;
  pid: string;
}) => {
  const { k } = props;
  const f = stepFill(k.bin, props.pid);
  const left = k.x + (k.slot - k.w) / 2;

  return (
    <DimGroup
      dim={props.active !== null && props.active !== k.bin}
      onPointerEnter={() => {
        props.onStep(k.bin);
      }}
      onPointerLeave={() => {
        props.onStep(null);
      }}
    >
      <HitRect height={HIT} width={k.slot} x={k.x} y={-HIT / 2} />
      <KeySwatch
        fill={f.fill}
        tone={f.fill === undefined ? f.className : undefined}
        x={left}
        y={-SWATCH / 2}
      />
      <Label
        className="pointer-events-none"
        dy="0.35em"
        voice="axis"
        x={left + SWATCH + SWATCH_GAP}
        y={0}
      >
        {k.label}
      </Label>
    </DimGroup>
  );
};

/** Room each side of a key's ink inside its touch slot; the row centres on ink. */
const pad = (k?: Key) => (k === undefined ? 0 : (k.slot - k.w) / 2);

/** The key row, centred under the map: one KeySwatch per step. */
export const Legend = (props: LegendProps) => {
  const { keys } = props;
  const last = keys.at(-1);
  const total = last === undefined ? 0 : last.x + last.slot;
  const slack = pad(last) - pad(keys.at(0));
  const left = Math.round(Math.max(0, (props.width - total + slack) / 2));

  return (
    <g transform={`translate(${left}, ${Math.round(props.y)})`}>
      {keys.map((k) => (
        <LegendKey
          active={props.active}
          k={k}
          key={k.bin}
          onStep={props.onStep}
          pid={props.pid}
        />
      ))}
    </g>
  );
};
