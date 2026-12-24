import type { GalleryEntry } from "../../gallery/types";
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
import { pyramidDemo } from "./pyramid.data";
import { RadialYear } from "./radial-year";
import { signupMonthsDemo } from "./radial-year.data";

/** Standard forms we lacked, drawn in the Hairline grammar. */
export const entries: GalleryEntry[] = [
  {
    family: "forms",
    id: "O5",
    name: "Against normal",
    render: () => <AreaDifference data={planWeeksDemo} />,
  },
  {
    family: "forms",
    id: "O6",
    name: "Goods exports",
    render: () => <ChordRing data={sharedWorkDemo} />,
  },
  {
    family: "forms",
    id: "O7",
    name: "A year by month",
    render: () => <RadialYear data={signupMonthsDemo} />,
  },
  {
    family: "forms",
    id: "O8",
    name: "Hot year",
    render: () => <BrushedOverview data={activeDaysDemo} />,
  },
  {
    family: "forms",
    id: "O9",
    name: "Towers by county",
    render: () => <CirclePack data={orgDemo} />,
  },
  {
    family: "forms",
    id: "O10",
    name: "Land by nation",
    render: () => <HatchedStack data={timeSharesDemo} />,
  },
  {
    family: "forms",
    id: "O11",
    name: "Share of orders",
    render: () => <ArrowPlot data={arrowPlotDemo} format={(v) => `${v}%`} />,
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
    render: () => <Pyramid data={pyramidDemo} format={(v) => `${v}%`} />,
  },
];
