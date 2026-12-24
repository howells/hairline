import type { GalleryEntry } from "../../gallery/types";
import { CircularGraph } from "./circular-graph";
import { circularGraphDemo } from "./circular-graph.data";
import { ForceGalaxy } from "./force-galaxy";
import { forceGalaxyDemo } from "./force-galaxy.data";
import { ThreadTriptych } from "./thread-triptych";
import { threadTriptychDemo } from "./thread-triptych.data";

/** Gallery entries for the big family, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    dark: true,
    family: "big",
    id: "B1",
    name: "Land borders",
    render: () => <CircularGraph data={circularGraphDemo} />,
    span: "full",
  },
  {
    family: "big",
    id: "B2",
    name: "Lines and stations",
    render: () => <ForceGalaxy data={forceGalaxyDemo} />,
  },
  {
    family: "big",
    id: "B3",
    name: "Mammal tree",
    render: () => <ThreadTriptych data={threadTriptychDemo} />,
    span: "full",
  },
];
