import { format as d3Format } from "d3-format";

import type { GalleryEntry } from "../../gallery/types";
import { fmtInt, fmtKInt } from "../../lib/format";
import { ArcMatrix } from "./arc-matrix";
import { arcMatrixDemo } from "./arc-matrix.data";
import { BarcodeLollipop } from "./barcode-lollipop";
import { barcodeLollipopDemo } from "./barcode-lollipop.data";
import { BrandSpectrum } from "./brand-spectrum";
import {
  brandSpectrumCompetitors,
  brandSpectrumDemo,
} from "./brand-spectrum.data";
import { BubbleAlmanac } from "./bubble-almanac";
import { bubbleAlmanacDemo } from "./bubble-almanac.data";
import { ClusterField } from "./cluster-field";
import { clusterFieldDemo } from "./cluster-field.data";
import { DotCascade } from "./dot-cascade";
import { dotCascadeDemo } from "./dot-cascade.data";
import { DottyMatrix } from "./dotty-matrix";
import { dottyMatrixDemo, dottyPeriodLabel } from "./dotty-matrix.data";
import { LaunchFan } from "./launch-fan";
import {
  ARRIVAL_WEEKS,
  arrivalWeekDate,
  launchFanDemo,
} from "./launch-fan.data";
import { RadialConvergence } from "./radial-convergence";
import { radialConvergenceDemo } from "./radial-convergence.data";
import { RadialPatchwork } from "./radial-patchwork";
import { radialPatchworkDemo } from "./radial-patchwork.data";

/** Gallery entries owned by agent lupi-a, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "lupi",
    id: "L1",
    name: "Spring arrivals",
    render: () => (
      <LaunchFan
        data={launchFanDemo}
        format={(v) => `${v.toFixed(2)}%`}
        periodDate={arrivalWeekDate}
        periods={ARRIVAL_WEEKS}
        startWord="arrived"
        title="Arrival week and peak reporting of each migrant, one spoke each"
        unit="week"
      />
    ),
  },
  {
    family: "lupi",
    id: "L2",
    name: "Named mates",
    render: () => (
      <DotCascade
        data={dotCascadeDemo}
        format={fmtKInt}
        noun="puzzles"
        title="Puzzles by named mate as stacked unit ticks"
        unit={10_000}
        unitNote="One tick = 10k puzzles"
      />
    ),
  },
  {
    family: "lupi",
    id: "L3",
    name: "Autumn tides",
    render: () => (
      <BarcodeLollipop
        data={barcodeLollipopDemo}
        ends={["High water", "Low water"]}
        format={(v) => `${d3Format(".2f")(v)} m`}
        title="One hairline per day, a lollipop at each day's high water"
        unit="m"
      />
    ),
  },
  {
    family: "lupi",
    id: "L4",
    name: "New woodland",
    render: () => (
      <ArcMatrix
        data={arcMatrixDemo}
        format={(v) => `${fmtInt(v)} ha`}
        noun="of new woodland"
        top={1}
      />
    ),
  },
  {
    family: "lupi",
    id: "L5",
    name: "Named storms",
    render: () => (
      <RadialConvergence
        data={radialConvergenceDemo}
        noun="storm"
        title="Named storms on a rim bundled into season hubs"
      />
    ),
  },
  {
    family: "lupi",
    id: "L6",
    name: "Grape families",
    render: () => (
      <ClusterField
        data={clusterFieldDemo}
        noun="variety"
        nouns="varieties"
        sizeNoun="ha"
        title="Grape families as a core cluster with satellite islands"
      />
    ),
  },
  {
    family: "lupi",
    id: "L7",
    name: "Four summits",
    render: () => (
      <BrandSpectrum
        competitors={brandSpectrumCompetitors}
        data={brandSpectrumDemo}
        title="Where one hill sits between opposing poles, against others"
        us="Ben Nevis"
      />
    ),
  },
  {
    family: "lupi",
    id: "L8",
    name: "Years gained",
    render: () => (
      <DottyMatrix
        cellLabel={dottyPeriodLabel}
        data={dottyMatrixDemo}
        format={(v) => v.toFixed(1)}
        height={360}
        noun="years gained"
        unitNote="Men's life expectancy at birth, gain since 1980–82"
      />
    ),
  },
  {
    family: "lupi",
    id: "L9",
    name: "Coffee growers",
    render: () => (
      <BubbleAlmanac
        coreName="Yield"
        coreUnit="t/ha"
        data={bubbleAlmanacDemo}
        flagLabel="Down on the year before"
        format={(v) => v.toFixed(2)}
        height={400}
        noun="Mt of green coffee"
        title="Circles of green coffee by country and year"
      />
    ),
  },
  {
    family: "lupi",
    id: "L10",
    name: "Solar flares",
    render: () => (
      <RadialPatchwork
        data={radialPatchworkDemo}
        noun="flare"
        outlined="class M or stronger"
        title="Solar flares overlaid on a 24-hour dial"
        zone="UTC"
      />
    ),
  },
];
