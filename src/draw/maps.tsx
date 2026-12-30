import { USChoropleth } from "../charts/maps/us-choropleth";
import { WorldChoropleth } from "../charts/maps/world-choropleth";
import type { mapsSchemas } from "../schema/catalogue/maps";
import { resolveFormat } from "../schema/format";
import type { Renderers } from "./types";

export const mapsCharts = {
  "us-choropleth": (p) => (
    <USChoropleth
      {...p}
      format={resolveFormat(p.format)}
      short={p.short === undefined ? undefined : resolveFormat(p.short)}
    />
  ),
  "world-choropleth": (p) => (
    <WorldChoropleth
      {...p}
      format={resolveFormat(p.format)}
      short={p.short === undefined ? undefined : resolveFormat(p.short)}
    />
  ),
} satisfies Renderers<typeof mapsSchemas>;
