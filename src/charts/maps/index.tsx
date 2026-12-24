import type { GalleryEntry } from "../../gallery/types";
import { USChoropleth } from "./us-choropleth";
import { usChoroplethDemo } from "./us-choropleth.data";
import { WorldChoropleth } from "./world-choropleth";
import { worldChoroplethDemo } from "./world-choropleth.data";

/** Gallery entries for the maps family, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "maps",
    id: "M1",
    name: "Christmas trees",
    render: () => (
      <USChoropleth
        data={usChoroplethDemo}
        thresholds={[10_000, 50_000, 250_000, 1_000_000]}
        title="Christmas trees cut in 2022, by state"
        unit="trees"
      />
    ),
  },
  {
    family: "maps",
    id: "M2",
    name: "Wine drinking",
    render: () => (
      <WorldChoropleth
        data={worldChoroplethDemo}
        format={(v) => v.toFixed(1)}
        highlight={["Portugal", "France", "Italy", "Australia", "Argentina"]}
        // Litres to the tenth; whole numbers stay whole in the key ("2+").
        short={(v) => (Number.isInteger(v) ? String(v) : v.toFixed(1))}
        thresholds={[1, 2, 3, 4]}
        title="Litres of pure alcohol from wine per person aged 15 and over, 2022, by country"
        unit="litres of pure alcohol from wine per person 15+, 2022"
      />
    ),
    span: "full",
  },
];
