// React-free. The lineage key's words and where each stands.

import { KEY } from "../marks";
import { sansWidth } from "../util";

/** The words for what can happen to a column. */
export interface LineageLabels {
  added: string;
  changed: string;
  dropped: string;
  /** A spell out of use, drawn dotted. */
  paused: string;
  /** A column that runs on to the floor, in the tip. */
  current: string;
}

export type LineageMark = "added" | "changed" | "dropped" | "paused";

/** Baseline to baseline when the key wraps. */
export const LINEAGE_KEY_LINE = 18;

/** Entries for the marks the data has, placed left to right and wrapped. */
export const placeLineageKey = (
  marks: LineageMark[],
  labels: LineageLabels,
  width: number
) => {
  let x = 0;
  let line = 0;

  return marks.map((mark) => {
    const w = KEY.swatch + KEY.gap + Math.ceil(sansWidth(labels[mark], 11));

    if (x > 0 && x + w > width) {
      x = 0;
      line += 1;
    }

    const at = { line, mark, name: labels[mark], x };
    x += w + KEY.entryGap;

    return at;
  });
};
