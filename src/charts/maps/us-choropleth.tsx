import { geoAlbersUsa } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { useMemo } from "react";

import { fifths } from "../../schema/catalogue/map-breaks";
import type { NoteProps } from "../../schema/options";
import { plain } from "../glance/util-a";
import { Choropleth } from "./choropleth";
import { compact } from "./scale";
import { usStates } from "./us-choropleth.data";
import type { StateDatum } from "./us-choropleth.data";

interface USChoroplethProps extends NoteProps {
  data: StateDatum[];
  /** Legend and tooltip text for states with no value. */
  emptyLabel?: string;
  format?: (v: number) => string;
  /** Upper cap on the map height; otherwise the map keeps its own aspect. */
  height?: number;
  /** Postal code(s) printed on the map; defaults to the three highest. */
  highlight?: string | string[];
  /** Short value for legend and labels, e.g. 96k. */
  short?: (v: number) => string;
  /** Four ascending breaks between the five shades; fifths of the data by default. */
  thresholds?: [number, number, number, number];
  /** Unit of the values, on the key and after the tooltip value. */
  unit?: string;
  /** The accessible name; the default reads the data. */
  title?: string;
}

const project = (size: [number, number], outlines: FeatureCollection) =>
  geoAlbersUsa().fitSize(size, outlines);

/**
 * M1 Real state outlines (Alaska and Hawaii inset lower left),
 * value as a dot screen in five steps, 1px outlines, a hover tooltip
 * and a legend scale that isolates a step.
 */
export const USChoropleth = (props: USChoroplethProps) => {
  const { data } = props;
  const format = props.format ?? plain;

  const rows = useMemo(
    () => data.map((d) => ({ key: d.state, value: d.value })),
    [data]
  );

  const ranked = data.toSorted((a, b) => b.value - a.value);

  const labels =
    props.highlight === undefined
      ? ranked.slice(0, 3).map((d) => d.state)
      : [props.highlight].flat();

  const top = ranked.slice(0, 5).map((d) => `${d.state} ${format(d.value)}`);

  return (
    <Choropleth
      ariaLabel={props.title ?? `Map of US states, highest: ${top.join(", ")}`}
      aspect={0.7}
      data={rows}
      emptyLabel={props.emptyLabel ?? "No data"}
      format={format}
      labels={labels}
      maxHeight={props.height ?? 420}
      note={props.unitNote}
      project={project}
      regions={usStates}
      short={props.short ?? compact}
      thresholds={props.thresholds ?? fifths(data.map((d) => d.value))}
      unit={props.unit}
    />
  );
};
