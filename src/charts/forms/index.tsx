import type { GalleryEntry } from "../../gallery/types";
import { fmtDegC } from "../../lib/format";
import { AreaDifference } from "./area-difference";
import { planWeeksDemo } from "./area-difference.data";
import { ArrowPlot } from "./arrow-plot";
import { arrowPlotDemo } from "./arrow-plot.data";
import { BrushedOverview } from "./brushed-overview";
import { activeDaysDemo } from "./brushed-overview.data";
import { Bullet } from "./bullet";
import { bulletDemo } from "./bullet.data";
import { ChordRing } from "./chord-ring";
import { sharedWorkDemo } from "./chord-ring.data";
import { CirclePack } from "./circle-pack";
import { orgDemo } from "./circle-pack.data";
import { HatchedStack } from "./hatched-stack";
import { timeSharesDemo } from "./hatched-stack.data";
import { Pyramid } from "./pyramid";
import { pyramidDemo, pyramidSides } from "./pyramid.data";
import { RadialYear } from "./radial-year";
import { signupMonthsDemo } from "./radial-year.data";

/** Value rules at whole degrees need no decimal ("30 °C"). */
const fmtWholeDegC = (v: number) => fmtDegC(v).replace(".0 °C", " °C");

/** Millions of pounds as billions ("£59.2bn"). */
const fmtBn = (v: number) => `£${(v / 1000).toFixed(1)}bn`;

/** Standard forms we lacked, drawn in the Hairline grammar. */
export const entries: GalleryEntry[] = [
  {
    family: "forms",
    id: "O5",
    name: "Against normal",
    render: () => (
      <AreaDifference
        data={planWeeksDemo}
        format={fmtDegC}
        formatTick={fmtWholeDegC}
        series={["2022", "Normal"]}
        title="Weekly mean temperature in Central England, 2022, against the 1991 to 2020 normal"
      />
    ),
  },
  {
    family: "forms",
    id: "O6",
    name: "Goods exports",
    render: () => (
      <ChordRing
        data={sharedWorkDemo}
        format={fmtBn}
        title="UK goods exports in 2025 between partners and kinds of goods"
      />
    ),
  },
  {
    family: "forms",
    id: "O7",
    name: "A year by month",
    render: () => (
      <RadialYear
        data={signupMonthsDemo}
        format={fmtDegC}
        formatTick={fmtWholeDegC}
        measure="mean daily maximum"
        title="Mean daily maximum temperature in Central England by month, 2022"
      />
    ),
  },
  {
    family: "forms",
    id: "O8",
    name: "Hot year",
    render: () => (
      <BrushedOverview
        data={activeDaysDemo}
        format={fmtDegC}
        formatTick={fmtWholeDegC}
      />
    ),
  },
  {
    family: "forms",
    id: "O9",
    name: "Towers by county",
    render: () => (
      <CirclePack
        data={orgDemo}
        noun="towers"
        title="Church towers with a ring of bells, by county"
      />
    ),
  },
  {
    family: "forms",
    id: "O10",
    name: "Land by nation",
    render: () => (
      <HatchedStack
        data={timeSharesDemo}
        title="Share of land by nation, 2021"
      />
    ),
  },
  {
    family: "forms",
    id: "O11",
    name: "Share of orders",
    render: () => (
      <ArrowPlot
        data={arrowPlotDemo}
        format={(v) => `${v}%`}
        periods={["Last year", "This year"]}
        unit="pt"
      />
    ),
  },
  {
    family: "forms",
    id: "O12",
    name: "Against plan",
    render: () => <Bullet data={bulletDemo} />,
  },
  {
    family: "forms",
    id: "O13",
    name: "Members by age",
    render: () => (
      <Pyramid
        data={pyramidDemo}
        format={(v) => `${v}%`}
        sides={pyramidSides}
      />
    ),
  },
];
