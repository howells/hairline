import type { GalleryEntry } from "../../gallery/types";
import { fmtInt } from "../../lib/format";
import { HairlineArea } from "./hairline-area";
import { hairlineAreaDemo } from "./hairline-area.data";
import { HairlineLine } from "./hairline-line";
import { hairlineLineDemo } from "./hairline-line.data";
import { PairedRungs } from "./paired-rungs";
import { pairedRungsDemo } from "./paired-rungs.data";
import { PlumbScatter } from "./plumb-scatter";
import { plumbScatterDemo } from "./plumb-scatter.data";
import { RungWaterfall } from "./rung-waterfall";
import { rungWaterfallDemo } from "./rung-waterfall.data";
import { StackedRungs } from "./stacked-rungs";
import { stackedRungsDemo, stackedRungsSeries } from "./stacked-rungs.data";
import { TickDonut } from "./tick-donut";
import { tickDonutDemo } from "./tick-donut.data";
import { TickRows } from "./tick-rows";
import { tickRowsDemo } from "./tick-rows.data";

/** Dollars to the pound, to the cent. */
const fmtDollars = (v: number) => `$${v.toFixed(2)}`;

/** A length of daylight in hours, as 15h 25m. */
const fmtDaylight = (v: number) => {
  const minutes = Math.round(v * 60);
  const rest = minutes % 60;
  const hours = `${Math.floor(minutes / 60)}h`;

  return rest === 0 ? hours : `${hours} ${rest}m`;
};

/** Billions of tonnes of CO2, to one decimal. */
const fmtGt = (v: number) => `${v.toFixed(1)}Gt`;

const fmtPounds = (v: number) => `£${fmtInt(v)}`;
const fmtMillions = (v: number) => `${(v / 1e6).toFixed(2)}m`;

/** Gallery entries owned by agent basics-a, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "basics",
    id: "F2",
    name: "Sterling in September",
    render: () => (
      <HairlineLine
        data={hairlineLineDemo}
        extreme="trough"
        format={fmtDollars}
        notes={[
          { at: "2022-09-12", detail: "$1.17", title: "Month's high" },
          {
            at: "2022-09-23",
            detail: "Tax cuts announced",
            title: "Mini-budget",
          },
        ]}
      />
    ),
  },
  {
    family: "basics",
    id: "F3",
    name: "Daylight in Tromsø",
    render: () => (
      <HairlineArea
        data={hairlineAreaDemo}
        format={fmtDaylight}
        notes={[
          { at: "2026-01-15", detail: "50 minutes", title: "The sun returns" },
          {
            at: "2026-07-24",
            detail: "68 days in all",
            title: "Last midnight sun",
          },
          { at: "2026-11-28", detail: "It stays down", title: "Polar night" },
        ]}
        ticks={[0, 6, 12, 18, 24]}
      />
    ),
  },
  {
    family: "basics",
    id: "F4",
    name: "Where the bill goes",
    render: () => (
      <TickDonut data={tickDonutDemo} format={fmtPounds} unit="a year" />
    ),
  },
  {
    family: "basics",
    id: "F5",
    name: "Birds counted",
    render: () => (
      <TickRows data={tickRowsDemo} format={fmtMillions} unit={50_000} />
    ),
  },
  {
    family: "basics",
    id: "F6",
    name: "Getting to work",
    render: () => (
      <PairedRungs
        data={pairedRungsDemo}
        format={(v) => `${v}%`}
        periods={["2011", "2021"]}
        unit={1}
      />
    ),
  },
  {
    family: "basics",
    id: "F7",
    name: "Medals by Games",
    render: () => (
      <StackedRungs data={stackedRungsDemo} series={stackedRungsSeries} />
    ),
  },
  {
    family: "basics",
    id: "F8",
    name: "Apple orchards",
    render: () => (
      <PlumbScatter
        data={plumbScatterDemo}
        format={(v) => `${v} t/ha`}
        formatX={(v) => (v === 0 ? "0" : `${v}k ha`)}
        unitNote="Area of orchard harvested, 2024"
        xDomain={[0, 340]}
        yDomain={[0, 55]}
        yLabel="Yield"
      />
    ),
  },
  {
    family: "basics",
    id: "F9",
    name: "Where carbon goes",
    render: () => <RungWaterfall data={rungWaterfallDemo} format={fmtGt} />,
  },
];
