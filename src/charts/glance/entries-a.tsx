import type { GalleryEntry } from "../../gallery/types";
import { fmtDegC } from "../../lib/format";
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

const percent = (v: number) => `${v}%`;

/** G11's river network, shared with G23, the same graph with one river singled out. */
export const rivers = {
  format: (v: number) => `${v.toFixed(1)} m³/s`,
  links: forceGraphDemo.links,
  nodes: forceGraphDemo.nodes,
};

/** Gallery entries owned by agent glance-a, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "glance",
    id: "G3",
    name: "A pint over time",
    render: () => (
      // The data is in pence: 477 reads £4.77.
      <ChunkyBars
        data={chunkyBarsDemo}
        format={(v) => `£${(v / 100).toFixed(2)}`}
      />
    ),
  },
  {
    family: "glance",
    id: "G4",
    name: "Pollen in honey",
    render: () => (
      <DotWaffle
        data={dotWaffleDemo}
        format={percent}
        highlight={0}
        title={`Share of the pollen in honey, one square for each per cent: ${dotWaffleDemo.map((d) => `${d.label} ${percent(d.value)}`).join(", ")}`}
      />
    ),
  },
  {
    family: "glance",
    id: "G5",
    name: "Long novels",
    render: () => (
      <PictorialBar
        data={pictorialBarDemo}
        format={(v) => `${v}k words`}
        unit={50}
      />
    ),
  },
  {
    family: "glance",
    id: "G6",
    name: "Moving between regions",
    render: () => (
      <CircularGraph
        nodes={circularGraphDemo.nodes}
        links={circularGraphDemo.links}
        format={(v) => `${v}k moves`}
      />
    ),
  },
  {
    family: "glance",
    id: "G7",
    name: "Indo-European",
    render: () => <TreeLR data={treeLRDemo} noun="languages" />,
  },
  {
    family: "glance",
    id: "G8",
    name: "Rain and river",
    render: () => (
      <RainfallDualArea
        data={rainfallDemo}
        inputName="rain"
        inputUnit="mm"
        outputName="flow"
        outputUnit="m³/s"
      />
    ),
  },
  {
    family: "glance",
    id: "G9",
    name: "Largest asteroids",
    render: () => (
      <ScatterMorph
        data={scatterMorphDemo}
        formatX={(v) => `${v}°`}
        formatY={(v) => v.toFixed(2)}
        unit="km"
        xLabel="Inclination"
        yLabel="Eccentricity"
      />
    ),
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
    render: () => <ForceGraph {...rivers} />,
  },
  {
    family: "glance",
    id: "G12",
    name: "Cold December",
    render: () => (
      <StaggerWave
        data={staggerWaveDemo}
        format={fmtDegC}
        highlight={staggerWaveColdest}
        title={`Daily mean temperature over ${staggerWaveDemo.length} days, from ${fmtDegC(Math.min(...staggerWaveDemo.map((d) => d.value)))} to ${fmtDegC(Math.max(...staggerWaveDemo.map((d) => d.value)))}.`}
        unit="°C"
      />
    ),
  },
];
