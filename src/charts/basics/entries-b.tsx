import type { GalleryEntry } from "../../gallery/types";
import { fmtInt } from "../../lib/format";
import { Candlestick } from "./candlestick";
import { candlestickDemo } from "./candlestick.data";
import { DotHeat } from "./dot-heat";
import { dotHeatDemo } from "./dot-heat.data";
import { DumbbellQueue } from "./dumbbell-queue";
import { dumbbellQueueDemo } from "./dumbbell-queue.data";
import { NestedTreemap } from "./nested-treemap";
import { nestedTreemapDemo } from "./nested-treemap.data";
import { RungHistogram } from "./rung-histogram";
import { rungHistogramDemo } from "./rung-histogram.data";
import { StreamRibbon } from "./stream-ribbon";
import { streamRibbonDemo } from "./stream-ribbon.data";
import { TickBox } from "./tick-box";
import { tickBoxDemo } from "./tick-box.data";
import { TickGauge } from "./tick-gauge";
import { tickGaugeDemo } from "./tick-gauge.data";

/** Minutes as h:mm, so 210 reads 3:30. */
const hoursMinutes = (v: number) =>
  `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;

/** Gallery entries owned by agent basics-b, in catalogue order. */
export const entries: GalleryEntry[] = [
  {
    family: "basics",
    id: "F10",
    name: "Hour of birth",
    render: () => (
      <DotHeat
        data={dotHeatDemo}
        format={(v) => `${v.toFixed(1)}%`}
        labelEvery={4}
      />
    ),
  },
  {
    family: "basics",
    id: "F11",
    name: "Rain so far",
    render: () => (
      <TickGauge
        data={tickGaugeDemo}
        format={(v) => `${Math.round(v)} mm`}
        labels={{ done: "Fallen", left: "To come" }}
      />
    ),
  },
  {
    family: "basics",
    id: "F12",
    name: "Museum visits",
    render: () => (
      <DumbbellQueue
        alert="none"
        data={dumbbellQueueDemo}
        ends={["0", "Millions of visits"]}
        format={(v) => v.toFixed(1)}
        labels={["2019", "2025"]}
        unit={0.25}
      />
    ),
  },
  {
    family: "basics",
    id: "F13",
    name: "Milk by use",
    render: () => (
      <NestedTreemap
        data={nestedTreemapDemo}
        format={(v) => `${fmtInt(v)}m litres`}
      />
    ),
  },
  {
    family: "basics",
    id: "F14",
    name: "Finish times",
    render: () => (
      <RungHistogram
        data={rungHistogramDemo}
        format={fmtInt}
        formatX={hoursMinutes}
        unit={50}
      />
    ),
  },
  {
    family: "basics",
    id: "F15",
    name: "Sunshine by season",
    render: () => (
      <TickBox data={tickBoxDemo} format={(v) => `${Math.round(v)} h`} />
    ),
  },
  {
    family: "basics",
    id: "F16",
    name: "Runs by source",
    render: () => (
      <StreamRibbon data={streamRibbonDemo} format={fmtInt} yearly />
    ),
  },
  {
    family: "basics",
    id: "F17",
    name: "Daily price",
    render: () => (
      <Candlestick
        data={candlestickDemo}
        format={fmtInt}
        formatPrice={(v) => v.toFixed(2)}
        unit="Synthetic price"
      />
    ),
  },
];
