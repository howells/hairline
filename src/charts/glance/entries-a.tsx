import type { GalleryEntry } from "../../gallery/types";
import { ChunkyBars } from "./chunky-bars";
import { chunkyBarsDemo } from "./chunky-bars.data";
import { CircularGraph } from "./circular-graph";
import { circularGraphDemo } from "./circular-graph.data";
import { DivergingBar } from "./diverging-bar";
import { divergingBarDemo } from "./diverging-bar.data";
import { DotWaffle } from "./dot-waffle";
import { dotWaffleDemo } from "./dot-waffle.data";
import { ForceGraph } from "./force-graph";
import { forceGraphDemo } from "./force-graph.data";
import { PictorialBar } from "./pictorial-bar";
import { pictorialBarDemo } from "./pictorial-bar.data";
import { RainfallDualArea } from "./rainfall-dual-area";
import { rainfallDemo } from "./rainfall-dual-area.data";
import { ScatterMorph } from "./scatter-morph";
import { scatterMorphDemo } from "./scatter-morph.data";
import { StaggerWave } from "./stagger-wave";
import { staggerWaveColdest, staggerWaveDemo } from "./stagger-wave.data";
import { TreeLR } from "./tree-lr";
import { treeLRDemo } from "./tree-lr.data";

/** Gallery entries owned by agent glance-a, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "glance",
    id: "G3",
    name: "A pint over time",
    render: () => <ChunkyBars data={chunkyBarsDemo} />,
  },
  {
    family: "glance",
    id: "G4",
    name: "Pollen in honey",
    render: () => <DotWaffle data={dotWaffleDemo} highlight={0} />,
  },
  {
    family: "glance",
    id: "G5",
    name: "Long novels",
    render: () => <PictorialBar data={pictorialBarDemo} />,
  },
  {
    family: "glance",
    id: "G6",
    name: "Moving between regions",
    render: () => (
      <CircularGraph
        nodes={circularGraphDemo.nodes}
        links={circularGraphDemo.links}
      />
    ),
  },
  {
    family: "glance",
    id: "G7",
    name: "Indo-European",
    render: () => <TreeLR data={treeLRDemo} />,
  },
  {
    family: "glance",
    id: "G8",
    name: "Rain and river",
    render: () => <RainfallDualArea data={rainfallDemo} />,
  },
  {
    family: "glance",
    id: "G9",
    name: "Largest asteroids",
    render: () => <ScatterMorph data={scatterMorphDemo} />,
  },
  {
    family: "glance",
    id: "G10",
    name: "Names rising, falling",
    render: () => <DivergingBar data={divergingBarDemo} />,
  },
  {
    family: "glance",
    id: "G11",
    name: "Into the Thames",
    render: () => (
      <ForceGraph nodes={forceGraphDemo.nodes} links={forceGraphDemo.links} />
    ),
  },
  {
    family: "glance",
    id: "G12",
    name: "Cold December",
    render: () => (
      <StaggerWave data={staggerWaveDemo} highlight={staggerWaveColdest} />
    ),
  },
];
