import { KEY } from "../marks";
import { clamp, sansWidth } from "../util";

/** Each key's pointer target is at least 44 by 44 CSS pixels. */
export const HIT = 44;

/** A key as laid out: its step, label, drawn width and slot (the touch target). */
export interface Key {
  bin: number;
  label: string;
  slot: number;
  w: number;
  x: number;
}

/** Keys left to right: no value (when shown), under the first break, then each break and up. */
export const legendRows = (props: {
  width: number;
  emptyLabel?: string;
  short: (v: number) => string;
  thresholds: readonly number[];
}): Key[][] => {
  const t = props.thresholds;

  const rows = [
    ...(props.emptyLabel === undefined
      ? []
      : [{ bin: -1, label: props.emptyLabel }]),
    { bin: 0, label: `<${props.short(t[0])}` },
    ...t.map((v, i) => ({ bin: i + 1, label: `${props.short(v)}+` })),
  ];

  const sized = rows.map((r) => {
    const w = KEY.swatch + KEY.gap + sansWidth(r.label, 12);

    return { ...r, slot: Math.max(HIT, Math.ceil(w)), w };
  });

  // Keep the swatches in order and balance whole keys across rows. Closing
  // the gap alone cannot fit the labels of large values on a phone.
  const rowsFor = (columns: number) => {
    const lines: (typeof sized)[] = [];

    for (let i = 0; i < sized.length; i += columns) {
      lines.push(sized.slice(i, i + columns));
    }

    return lines;
  };

  const room = (line: typeof sized) =>
    props.width - line.reduce((sum, k) => sum + k.slot, 0);

  let lines = rowsFor(sized.length);

  for (
    let n = 2;
    n <= sized.length &&
    lines.some((line) => room(line) < 4 * (line.length - 1));
    n += 1
  ) {
    lines = rowsFor(Math.ceil(sized.length / n));
  }

  return lines.map((line) => {
    const gap = clamp(
      room(line) / Math.max(1, line.length - 1),
      0,
      KEY.entryGap
    );

    let x = 0;

    return line.map((k) => {
      const key = { ...k, x };

      x += k.slot + gap;

      return key;
    });
  });
};
