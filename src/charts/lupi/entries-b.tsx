import type { GalleryEntry } from "../../gallery/types";
import { fmtDegC } from "../../lib/format";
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
    render: () => (
      <TrendLineage
        data={trendLineageDemo}
        labels={{
          added: "Added",
          changed: "Renamed or redrawn",
          current: "In use today",
          dropped: "Retired",
          paused: "Suspended",
        }}
        title="Sea area lineage"
        years={[1924, 2026]}
      />
    ),
  },
  {
    family: "lupi",
    id: "L14",
    name: "A hundred donors",
    render: () => (
      <HundredField
        data={hundredFieldDemo}
        title="A hundred donors by blood type"
        unit="donors"
      />
    ),
  },
  {
    family: "lupi",
    id: "L13",
    name: "Library earnings",
    render: () => (
      <HourglassStream
        data={hourglassDemo}
        shareLabel="Of the band before"
        title="Library earnings"
      />
    ),
  },
  {
    family: "lupi",
    id: "L12",
    name: "Lights by keeper",
    render: () => (
      <TypeColonnade
        data={typeColonnadeDemo}
        ownerNoun="keepers"
        relation="kept by"
        title="Lights by keeper"
        unit="lights"
      />
    ),
  },
  {
    family: "lupi",
    id: "L15",
    name: "Days out",
    render: () => (
      <BallotTally
        data={ballotTallyDemo}
        noun="went"
        title="Days out"
        total={100}
        unitNote="Of every 100 people"
      />
    ),
  },
  {
    family: "lupi",
    id: "L16",
    name: "Letter pairs",
    render: () => (
      <MatrixHeat
        axes={["First", "Next"]}
        data={matrixHeatDemo}
        join="then"
        thresholds={[5, 10, 15, 20]}
        title="Letter pairs"
        unit="%"
      />
    ),
  },
  {
    family: "lupi",
    id: "L17",
    name: "A year of births",
    render: () => (
      <CalendarHeat
        data={calendarHeatDemo}
        title="Daily births"
        unit="births"
      />
    ),
    span: "full",
  },
  {
    family: "lupi",
    id: "L19",
    name: "January by decade",
    render: () => (
      <Ridgeline
        data={ridgelineDemo}
        domain={[-12, 12]}
        format={(v) => (v === 0 ? "0" : fmtDegC(v))}
        highlight="2010s"
        title="January daily mean temperature by decade"
      />
    ),
  },
  {
    family: "lupi",
    id: "L20",
    name: "Twelve cheeses",
    render: () => (
      <ParallelCoordinates
        data={parallelDemo}
        highlight="Roquefort"
        nouns="cheeses"
        title="Twelve cheeses"
        unitNote="Per 100 g"
      />
    ),
  },
];
