import type { GalleryEntry } from "../../gallery/types";
import { ArcMatrix } from "./arc-matrix";
import { arcMatrixDemo } from "./arc-matrix.data";
import { BarcodeLollipop } from "./barcode-lollipop";
import { barcodeLollipopDemo } from "./barcode-lollipop.data";
import { BrandSpectrum } from "./brand-spectrum";
import { brandSpectrumDemo } from "./brand-spectrum.data";
import { BubbleAlmanac } from "./bubble-almanac";
import { bubbleAlmanacDemo } from "./bubble-almanac.data";
import { ClusterField } from "./cluster-field";
import { clusterFieldDemo } from "./cluster-field.data";
import { DotCascade } from "./dot-cascade";
import { dotCascadeDemo } from "./dot-cascade.data";
import { DottyMatrix } from "./dotty-matrix";
import { dottyMatrixDemo } from "./dotty-matrix.data";
import { LaunchFan } from "./launch-fan";
import { launchFanDemo } from "./launch-fan.data";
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
    render: () => <LaunchFan data={launchFanDemo} />,
  },
  {
    family: "lupi",
    id: "L2",
    name: "Named mates",
    render: () => <DotCascade data={dotCascadeDemo} />,
  },
  {
    family: "lupi",
    id: "L3",
    name: "Autumn tides",
    render: () => <BarcodeLollipop data={barcodeLollipopDemo} />,
  },
  {
    family: "lupi",
    id: "L4",
    name: "New woodland",
    render: () => <ArcMatrix data={arcMatrixDemo} top={1} />,
  },
  {
    family: "lupi",
    id: "L5",
    name: "Named storms",
    render: () => <RadialConvergence data={radialConvergenceDemo} />,
  },
  {
    family: "lupi",
    id: "L6",
    name: "Grape families",
    render: () => <ClusterField data={clusterFieldDemo} />,
  },
  {
    family: "lupi",
    id: "L7",
    name: "Four summits",
    render: () => <BrandSpectrum data={brandSpectrumDemo} />,
  },
  {
    family: "lupi",
    id: "L8",
    name: "Years gained",
    render: () => <DottyMatrix data={dottyMatrixDemo} />,
  },
  {
    family: "lupi",
    id: "L9",
    name: "Coffee growers",
    render: () => <BubbleAlmanac data={bubbleAlmanacDemo} height={400} />,
  },
  {
    family: "lupi",
    id: "L10",
    name: "Solar flares",
    render: () => <RadialPatchwork data={radialPatchworkDemo} />,
  },
];
