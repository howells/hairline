// Line-end labels in a narrow column: the hero's value stands under its name
// rather than beside it, so the margin is only as wide as the wider of the two.

import { EndLabels } from "../end-labels";
import { LEAD, TEXT_GAP, placeEndLabels } from "../line-ends";
import type { EndOptions, EndSeries } from "../line-ends";
import { Label } from "../text";
import { bare } from "./room";

/** Room between two names: the hero's takes two lines, px. */
const STACK_GAP = 32;

/** The value's line under the hero's name, px. */
const VALUE_LINE = 13;

export const StackedEndLabels = (props: {
  series: readonly EndSeries[];
  options: EndOptions;
  /** Where the lines end. */
  x: number;
}) => {
  const placed = placeEndLabels(bare(props.series), {
    ...props.options,
    gap: STACK_GAP,
    max: props.options.max - VALUE_LINE,
  });

  const hero = placed.labels.find((l) => l.hero);
  const display = props.series.find((s) => s.name === hero?.name)?.display;

  return (
    <g>
      <EndLabels placed={placed} x={props.x} />
      {hero === undefined ? null : (
        <Label
          className="fade"
          middle
          voice="value"
          x={props.x + LEAD + TEXT_GAP}
          y={hero.y + VALUE_LINE}
        >
          {display}
        </Label>
      )}
    </g>
  );
};
