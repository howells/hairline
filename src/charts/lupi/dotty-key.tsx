import { scaleSqrt } from "d3-scale";

import { glyphBox } from "../glyph-box";
import { GlyphKey } from "../glyph-key";
import type { DottyGroup } from "./dotty-matrix.data";

interface DottyKeyProps {
  cellLabel: (k: number) => string;
  format: (v: number) => string;
  /** The plane drawn large: the chart's hero. */
  group: DottyGroup | undefined;
  /** Cells to a side. */
  n: number;
  noun: string;
  width: number;
}

/** One real plane drawn large: its first and last cells, reading order and dot size. */
export const DottyKey = (props: DottyKeyProps) => {
  const { group, n } = props;

  if (group === undefined || group.values.length === 0) {
    return null;
  }

  const box = glyphBox(props.width);
  const halfW = box.size / 2;
  const a = halfW / (n - 1 + 1.55);
  const last = group.values.length - 1;

  const radius = scaleSqrt()
    .domain([0, Math.max(1, ...group.values)])
    .range([0, a * 0.3]);

  // The chart's own projection: a row runs down to the right.
  const at = (k: number): [number, number] => {
    const i = Math.floor(k / n);
    const j = k % n;

    return [box.cx + (j - i) * a, box.cy + (i + j - (n - 1)) * (a / 2)];
  };

  // The largest dot sizes the key.
  const big = group.values.indexOf(Math.max(...group.values));
  const value = `${props.format(group.values[big])} ${props.noun}`.trim();
  const rowEnd = Math.min(n - 1, last);

  return (
    <GlyphKey
      box={box}
      label={`How to read one plane: ${group.label}, ${props.cellLabel(0)} to ${props.cellLabel(last)}`}
      parts={[
        { at: at(0), detail: props.cellLabel(0), name: "First" },
        { at: at(rowEnd), detail: "Rows run down right", name: "Order" },
        { at: at(last), detail: props.cellLabel(last), name: "Last" },
        { at: at(big), detail: value, name: "Dot area" },
      ]}
      record={group.label}
      width={props.width}
    >
      <path
        className="stroke-l5 fill-paper"
        d={`M${box.cx},${box.cy - halfW / 2}L${box.cx + halfW},${box.cy}L${box.cx},${box.cy + halfW / 2}L${box.cx - halfW},${box.cy}Z`}
      />
      <line
        className="stroke-l2 shape-smooth"
        x1={at(0)[0]}
        x2={at(rowEnd)[0]}
        y1={at(0)[1]}
        y2={at(rowEnd)[1]}
      />
      {group.values.map((v, k) =>
        v <= 0 ? null : (
          <circle
            className="fill-hero"
            cx={at(k)[0]}
            cy={at(k)[1]}
            key={`${group.label}-${props.cellLabel(k)}`}
            r={Math.max(1.5, radius(v))}
          />
        )
      )}
    </GlyphKey>
  );
};
