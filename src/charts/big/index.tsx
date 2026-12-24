import type { GalleryEntry } from "../../gallery/types";
import { CircularGraph } from "./circular-graph";
import { circularGraphDemo } from "./circular-graph.data";
import { ForceGalaxy } from "./force-galaxy";
import { forceGalaxyDemo } from "./force-galaxy.data";
import { ThreadTriptych } from "./thread-triptych";
import { threadTriptychDemo } from "./thread-triptych.data";

/** B1's ring of countries, shared with B4, the same ring with one singled out. */
export const borders = {
  data: circularGraphDemo,
  linkUnit: "shown",
  sizeUnit: "land neighbours",
  title: `Land borders: ${circularGraphDemo.nodes.length} countries on a ring, ${circularGraphDemo.links.length} shared borders`,
};

/** B2's network, shared with B5, the same network with one line singled out. */
export const underground = {
  data: forceGalaxyDemo,
  format: (v: number) => `${v.toFixed(1)}m`,
  title: `Underground lines and stations: ${forceGalaxyDemo.nodes.length} nodes in ${new Set(forceGalaxyDemo.nodes.map((n) => n.domain)).size} lines`,
  unit: "entries and exits a year",
};

/** Gallery entries for the big family, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    dark: true,
    family: "big",
    id: "B1",
    name: "Land borders",
    render: () => <CircularGraph {...borders} />,
    span: "full",
  },
  {
    family: "big",
    id: "B2",
    name: "Lines and stations",
    render: () => <ForceGalaxy {...underground} />,
  },
  {
    family: "big",
    id: "B3",
    name: "Mammal tree",
    render: () => (
      <ThreadTriptych
        data={threadTriptychDemo}
        headings={["Genera", "Families", "Orders", "Superorders"]}
        title="Mammal tree: 35 genera in 18 families in 6 orders in 2 superorders"
      />
    ),
    span: "full",
  },
];
