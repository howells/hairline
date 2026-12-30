import { quantile } from "d3-array";

/** The default breaks: fifths of the data, rounded to two figures. */
export const fifths = (values: number[]): [number, number, number, number] => {
  const at = (p: number) => Number((quantile(values, p) ?? 0).toPrecision(2));

  return [at(0.2), at(0.4), at(0.6), at(0.8)];
};
