import type { ReactElement } from "react";
import type { z } from "zod";

/** Adapt validated JSON to the chart's React props, including callbacks and dates. */
export type Renderers<S extends Record<string, z.ZodType>> = {
  [K in keyof S]: (props: z.output<S[K]>) => ReactElement;
};
