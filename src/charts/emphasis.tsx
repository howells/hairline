import type { GalleryEntry } from "../gallery/types";
import { PlumbScatter } from "./basics/plumb-scatter";
import { plumbScatterDemo } from "./basics/plumb-scatter.data";
import { borders, underground } from "./big";
import { CircularGraph } from "./big/circular-graph";
import { ForceGalaxy } from "./big/force-galaxy";
import { rivers } from "./glance/entries-a";
import { ForceGraph } from "./glance/force-graph";

/*
 * The same charts with one thing singled out: a hero group against grey or
 * faint ink, and a network faded out from the node it opens on. The ribbon
 * charts need no entry of their own; their gradients are in their plates.
 */

const apples = (context: "grey" | "opacity") => (
  <PlumbScatter
    context={context}
    data={plumbScatterDemo}
    format={(v) => `${v} t/ha`}
    formatX={(v) => (v === 0 ? "0" : `${v}k ha`)}
    hero={["Chile", "South Africa", "Italy"]}
    labelled={["Chile", "South Africa", "Italy"]}
    unitNote="Area of orchard harvested, 2024"
    xDomain={[0, 340]}
    yDomain={[0, 55]}
    yLabel="Yield"
  />
);

export const entries: GalleryEntry[] = [
  {
    family: "basics",
    id: "F20",
    name: "Best yields",
    render: () => apples("grey"),
  },
  {
    family: "basics",
    id: "F21",
    name: "Faint crowd",
    render: () => apples("opacity"),
  },
  {
    family: "glance",
    id: "G23",
    name: "From the Wey",
    render: () => <ForceGraph {...rivers} selected="Wey" />,
  },
  {
    family: "big",
    id: "B4",
    name: "From Germany",
    render: () => <CircularGraph {...borders} selected="Germany" />,
    span: "full",
  },
  {
    family: "big",
    id: "B5",
    name: "From Piccadilly",
    render: () => <ForceGalaxy {...underground} selected="Piccadilly" />,
  },
];
