import { geoEqualEarth } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useMemo } from "react";

import { fifths } from "../../schema/catalogue/map-breaks";
import type { NoteProps } from "../../schema/options";
import { plain } from "../glance/util-a";
import { Choropleth } from "./choropleth";
import { withoutRemoteIslets, withoutWrappedParts } from "./geo";
import { compact } from "./scale";
import { worldCountries } from "./world-choropleth.data";
import type { CountryDatum } from "./world-choropleth.data";

interface WorldChoroplethProps extends NoteProps {
  data: CountryDatum[];
  /** Legend and tooltip text for countries with no value. */
  emptyLabel?: string;
  format?: (v: number) => string;
  /** Upper cap on the map height; otherwise the map keeps its own aspect. */
  height?: number;
  /** Countries (by name) printed on the map, with their code; defaults to the five highest. */
  highlight?: string | string[];
  short?: (v: number) => string;
  /** Four ascending breaks between the five shades; fifths of the data by default. */
  thresholds?: [number, number, number, number];
  /** Unit of the values, on the key and after the tooltip value. */
  unit?: string;
  /** The accessible name; the default reads the data. */
  title?: string;
}

const project = (size: [number, number], outlines: FeatureCollection) =>
  geoEqualEarth().fitSize(size, outlines);

/**
 * Outlines without far-flung specks (Hawaii would be a stray dot in the
 * Pacific) or slivers thrown across the antimeridian to the map's far edge.
 */
const regions = worldCountries.map((r) =>
  withoutRemoteIslets(withoutWrappedParts(r))
);

/**
 * M2 Equal Earth projection, value as a dot screen in five
 * steps, countries with no figure as bare paper, 1px outlines, a hover tooltip and a
 * legend scale that isolates a step.
 */
export const WorldChoropleth = (props: WorldChoroplethProps) => {
  const { data } = props;
  const format = props.format ?? plain;

  const rows = useMemo(
    () =>
      data.map((d) => ({
        dx: d.dx,
        dy: d.dy,
        key: d.country,
        label: d.code,
        value: d.value,
      })),
    [data]
  );

  const ranked = data.toSorted((a, b) => b.value - a.value);

  const labels =
    props.highlight === undefined
      ? ranked.slice(0, 5).map((d) => d.country)
      : [props.highlight].flat();

  const top = ranked
    .slice(0, 5)
    .map((d) => `${d.code ?? d.country} ${format(d.value)}`);

  return (
    <Choropleth
      ariaLabel={props.title ?? `World map, highest: ${top.join(", ")}`}
      aspect={0.46}
      data={rows}
      emptyLabel={props.emptyLabel ?? "No data"}
      format={format}
      labels={labels}
      maxHeight={props.height ?? 480}
      note={props.unitNote}
      project={project}
      regions={regions}
      short={props.short ?? compact}
      thresholds={props.thresholds ?? fifths(data.map((d) => d.value))}
      unit={props.unit}
    />
  );
};
