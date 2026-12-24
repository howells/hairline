import type { GalleryEntry } from "../../gallery/types";
import { BallotTally } from "./ballot-tally";
import { ballotTallyDemo } from "./ballot-tally.data";
import { CalendarHeat } from "./calendar-heat";
import { calendarHeatDemo } from "./calendar-heat.data";
import { HourglassStream } from "./hourglass-stream";
import { hourglassDemo } from "./hourglass-stream.data";
import { HundredField } from "./hundred-field";
import { hundredFieldDemo } from "./hundred-field.data";
import { MatrixHeat } from "./matrix-heat";
import { matrixHeatDemo } from "./matrix-heat.data";
import { ParallelCoordinates } from "./parallel-coordinates";
import { parallelDemo } from "./parallel-coordinates.data";
import { Ridgeline } from "./ridgeline";
import { ridgelineDemo } from "./ridgeline.data";
import { TrendLineage } from "./trend-lineage";
import { trendLineageDemo } from "./trend-lineage.data";
import { TypeColonnade } from "./type-colonnade";
import { typeColonnadeDemo } from "./type-colonnade.data";

/** Gallery entries owned by agent lupi-b, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "lupi",
    id: "L11",
    name: "Sea areas",
    render: () => <TrendLineage data={trendLineageDemo} years={[1924, 2026]} />,
  },
  {
    family: "lupi",
    id: "L14",
    name: "A hundred donors",
    render: () => <HundredField data={hundredFieldDemo} />,
  },
  {
    family: "lupi",
    id: "L13",
    name: "Library earnings",
    render: () => <HourglassStream data={hourglassDemo} />,
  },
  {
    family: "lupi",
    id: "L12",
    name: "Lights by keeper",
    render: () => <TypeColonnade data={typeColonnadeDemo} unit="lights" />,
  },
  {
    family: "lupi",
    id: "L15",
    name: "Days out",
    render: () => <BallotTally data={ballotTallyDemo} />,
  },
  {
    family: "lupi",
    id: "L16",
    name: "Letter pairs",
    render: () => (
      <MatrixHeat data={matrixHeatDemo} thresholds={[5, 10, 15, 20]} />
    ),
  },
  {
    family: "lupi",
    id: "L17",
    name: "A year of births",
    render: () => <CalendarHeat data={calendarHeatDemo} unit="births" />,
    span: "full",
  },
  {
    family: "lupi",
    id: "L19",
    name: "January by decade",
    render: () => <Ridgeline data={ridgelineDemo} highlight="2010s" />,
  },
  {
    family: "lupi",
    id: "L20",
    name: "Twelve cheeses",
    render: () => (
      <ParallelCoordinates data={parallelDemo} highlight="Roquefort" />
    ),
  },
];
