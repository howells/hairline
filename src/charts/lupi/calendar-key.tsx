import { Label } from "../text";
import { KeySwatch } from "../texture";
import { stagger } from "../util";
import { KEY_LINE } from "./calendar-key-layout";
import type { placeKey } from "./calendar-key-layout";

/** The same dot screens as the days, each with the counts it stands for. */
export const CalendarKey = (props: {
  entries: ReturnType<typeof placeKey>;
  x: number;
  y: number;
}) => (
  <g className="fade" style={stagger(10)}>
    {props.entries.map((e) => (
      <g key={e.name}>
        <KeySwatch
          fill={e.fill}
          x={props.x + e.x}
          y={props.y - 6 + e.line * KEY_LINE}
        />
        <Label
          middle
          voice="axis"
          x={props.x + e.x + e.lead}
          y={props.y + e.line * KEY_LINE}
        >
          {e.name}
        </Label>
      </g>
    ))}
  </g>
);
