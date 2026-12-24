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
    render: () => <USChoropleth data={usChoroplethDemo} unit="trees" />,
  },
  {
    family: "maps",
    id: "M2",
    name: "Wine drinking",
    render: () => (
      <WorldChoropleth
        data={worldChoroplethDemo}
        unit="litres of pure alcohol a year"
      />
    ),
    span: "full",
  },
];
