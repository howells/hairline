import { Dot, Ring } from "../markers";
import { KEY } from "../marks";
import { Label } from "../text";
import { DottedLine } from "../texture";
import { TEXTURE_PITCH } from "../texture-ids";
import { stagger } from "../util";
import { LINEAGE_KEY_LINE } from "./lineage-key-layout";
import type { LineageMark, placeLineageKey } from "./lineage-key-layout";

/** The mark itself, as the columns draw it, `x` and `y` at its centre. */
const Glyph = ({ mark, x, y }: { mark: LineageMark; x: number; y: number }) => {
  if (mark === "added") {
    return <Dot className="fill-l3" cx={x} cy={y} size="md" />;
  }

  if (mark === "changed") {
    return <Ring className="stroke-l3" cx={x} cy={y} size="md" />;
  }

  if (mark === "dropped") {
    return <Dot className="fill-l5" cx={x} cy={y} size="xs" />;
  }

  return (
    <DottedLine
      pitch={TEXTURE_PITCH.dense}
      tone="fill-l3"
      x0={x}
      x1={x}
      y0={y - 6}
      y1={y + 6}
    />
  );
};

export const LineageKey = (props: {
  entries: ReturnType<typeof placeLineageKey>;
  x: number;
  y: number;
}) => (
  <g className="fade" style={stagger(8)}>
    {props.entries.map((e) => {
      const y = props.y + e.line * LINEAGE_KEY_LINE;

      return (
        <g key={e.mark}>
          <Glyph mark={e.mark} x={props.x + e.x + KEY.swatch / 2} y={y} />
          <Label
            middle
            voice="axis"
            x={props.x + e.x + KEY.swatch + KEY.gap}
            y={y}
          >
            {e.name}
          </Label>
        </g>
      );
    })}
  </g>
);
