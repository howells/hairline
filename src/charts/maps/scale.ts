import { quantile } from "d3-array";

import { plain } from "../glance/util-a";

/** Short value for the key and the map: 96k, 4.8m, 6.8. */
export const compact = (v: number) => {
  if (Math.abs(v) >= 1e6) {
    return `${plain(Number((v / 1e6).toFixed(1)))}m`;
  }

  if (Math.abs(v) >= 1e3) {
    return `${plain(Number((v / 1e3).toFixed(1)))}k`;
  }

  return plain(Number(v.toPrecision(3)));
};

/** The default breaks: fifths of the data, rounded to two figures. */
export const fifths = (values: number[]): [number, number, number, number] => {
  const at = (p: number) => Number((quantile(values, p) ?? 0).toPrecision(2));

  return [at(0.2), at(0.4), at(0.6), at(0.8)];
};
