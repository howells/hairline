import { createContext } from "react";

import type { ScaleOptions } from "../schema/scale";

/** The slide-scale options of the nearest Plot, read by ChartSvg. */
export const ScaleContext = createContext<ScaleOptions>({});

/** The shown width of a `fit` svg over the width it was drawn at. */
const fitted = (svg: SVGSVGElement) =>
  svg.getBoundingClientRect().width /
  Number(svg.getAttribute("viewBox")?.split(" ")[2]);

/**
 * How much larger than its drawing the svg is shown: `scale`, unless `fit`,
 * which has to be measured: a chart drawn at a fixed width can be shown in a
 * container of any other.
 */
export const magnification = (
  svg: SVGSVGElement | null,
  { fit, scale }: ScaleOptions
) => {
  if (fit !== true) {
    return scale ?? 1;
  }

  return svg === null ? 1 : fitted(svg);
};
