// React-free. The calendar key's words and where each stands.

import { fmtInt } from "../../lib/format";
import { KEY } from "../marks";
import { paint } from "../texture-ids";
import { sansWidth } from "../util";

/** Baseline to baseline when the key wraps. */
export const KEY_LINE = 20;

export interface KeyEntry {
  /** The step's pattern fill. */
  fill: string;
  name: string;
}

/** The names of the steps between `breaks`, then the most with its unit. */
export const keyEntries = (
  breaks: number[],
  max: number,
  unit: string,
  screen: (step: number) => string
): KeyEntry[] => [
  ...Array.from({ length: breaks.length + 1 }, (_, k) => {
    const from = breaks[k - 1];
    const to = breaks[k];
    let name = "Any";

    if (from !== undefined && to !== undefined) {
      name = `${fmtInt(from)}–${fmtInt(to - 1)}`;
    } else if (to !== undefined) {
      name = `Under ${fmtInt(to)}`;
    } else if (from !== undefined) {
      name = `${fmtInt(from)} and over`;
    }

    return { fill: paint(screen(k)), name };
  }),
  {
    fill: paint(screen(breaks.length + 1)),
    name: `Most, ${fmtInt(max)} ${unit}`,
  },
];

/** Entries placed left to right, wrapping at `width`. */
export const placeKey = (entries: KeyEntry[], width: number) => {
  let x = 0;
  let line = 0;

  return entries.map((entry) => {
    const lead = KEY.swatch + KEY.gap;
    const w = lead + Math.ceil(sansWidth(entry.name, 11));

    if (x > 0 && x + w > width) {
      x = 0;
      line += 1;
    }

    const at = { ...entry, lead, line, x };
    x += w + KEY.entryGap;

    return at;
  });
};
