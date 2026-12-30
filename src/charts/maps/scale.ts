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
